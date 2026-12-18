"""Transactional department manager appointment service."""

from django.core.exceptions import ValidationError
from django.db import transaction

from accounts.models import Department

from ...viam_models import (
    OrganizationalPerson,
    DepartmentManagerAssignment,
)

from .establishment_workflow import (
    EstablishmentWorkflow as Workflow,
    WorkflowError,
)

from .establishment_validators import StepValidationError


CURRENT_STATUSES = ["pending", "active"]


class DepartmentAssignmentService:

    @staticmethod
    def validate_id(value, field):
        if (
            type(value) is not int
            or not 0 < value <= 9223372036854775807
        ):
            raise StepValidationError({
                field: "شناسه نامعتبر است"
            })

    @classmethod
    @transaction.atomic
    def appoint(
        cls,
        request_id,
        actor,
        department_id,
        person_id,
    ):
        cls.validate_id(department_id, "departmentId")
        cls.validate_id(person_id, "personId")

        governance = Workflow.get_locked_request(
            request_id,
            actor,
        )

        Workflow.ensure_can_manage(governance, actor)

        if governance.current_step != 8:
            raise WorkflowError(
                "پرونده در مرحله معرفی واحدها نیست",
                "step_conflict",
            )

        completed = set(
            governance.step_records.filter(
                is_completed=True,
                step_number__lt=8,
            ).values_list("step_number", flat=True)
        )

        if completed != set(range(1, 8)):
            raise WorkflowError(
                "تکمیل مستند هفت مرحله قبلی الزامی است",
                "reconciliation_required",
            )

        department = (
            Department.objects.select_for_update()
            .filter(
                pk=department_id,
                organization_id=governance.organization_id,
            )
            .exclude(status="inactive")
            .first()
        )

        if department is None:
            raise StepValidationError({
                "departmentId": "واحد سازمانی معتبر یافت نشد"
            })

        person = (
            OrganizationalPerson.objects.select_for_update()
            .filter(
                pk=person_id,
                organization_id=governance.organization_id,
                affiliation_type="internal",
                is_active=True,
            )
            .first()
        )

        if person is None:
            raise StepValidationError({
                "personId": "شخص فعال درون‌سازمانی یافت نشد"
            })

        current = (
            DepartmentManagerAssignment.objects
            .select_for_update()
            .filter(
                department=department,
                status__in=CURRENT_STATUSES,
            )
            .first()
        )

        if current:
            if (
                current.person_id == person.pk
                and current.governance_id == governance.pk
            ):
                try:
                    current.full_clean()
                except ValidationError as error:
                    raise StepValidationError(
                        error.message_dict
                    )

                return current, False

            raise StepValidationError({
                "departmentId": (
                    "این واحد دارای انتصاب جاری است؛ "
                    "ابتدا وضعیت مسئول قبلی تعیین شود"
                )
            })

        if DepartmentManagerAssignment.objects.filter(
            person=person,
            status__in=CURRENT_STATUSES,
        ).exists():
            raise StepValidationError({
                "personId": (
                    "این شخص دارای مسئولیت جاری "
                    "در واحد دیگری است"
                )
            })

        assignment = DepartmentManagerAssignment(
            governance=governance,
            department=department,
            person=person,
            appointed_by=actor,
            status="pending",
        )

        try:
            assignment.full_clean()
        except ValidationError as error:
            raise StepValidationError(error.message_dict)

        assignment.save()

        Workflow.record_history(
            governance,
            8,
            "department_manager_appointed",
            actor,
            notes=(
                f"assignment_id={assignment.pk}; "
                f"department_id={department.pk}; "
                f"person_id={person.pk}"
            ),
        )

        return assignment, True


    @classmethod
    @transaction.atomic
    def cancel(
        cls,
        request_id,
        actor,
        assignment_id,
        reason,
    ):
        from django.utils import timezone
        from ...viam_models import DepartmentManagerInvitation
        from .department_invitation import (
            DepartmentInvitationService,
        )

        cls.validate_id(
            assignment_id,
            "assignmentId",
        )

        if (
            not isinstance(reason, str)
            or not reason.strip()
            or len(reason.strip()) > 1000
        ):
            raise StepValidationError({
                "reason": "دلیل خاتمه انتصاب الزامی است"
            })

        reason = reason.strip()

        governance = Workflow.get_locked_request(
            request_id,
            actor,
        )

        Workflow.ensure_can_manage(
            governance,
            actor,
        )

        if governance.current_step != 8:
            raise WorkflowError(
                "اصلاح انتصاب فقط در مرحله هشتم مجاز است",
                "step_conflict",
            )

        assignment = (
            DepartmentManagerAssignment.objects
            .select_for_update()
            .filter(
                pk=assignment_id,
                governance=governance,
                department__organization_id=(
                    governance.organization_id
                ),
                person__organization_id=(
                    governance.organization_id
                ),
            )
            .first()
        )

        if assignment is None:
            raise WorkflowError(
                "انتصاب یافت نشد",
                "not_found",
            )

        if assignment.status != "pending":
            raise WorkflowError(
                "فقط انتصاب اولیه قابل لغو است",
                "invalid_status",
            )

        person = (
            OrganizationalPerson.objects
            .select_for_update()
            .get(pk=assignment.person_id)
        )

        if (
            person.user_account_id
            or DepartmentManagerInvitation.objects.filter(
                assignment=assignment,
                status="accepted",
            ).exists()
        ):
            raise StepValidationError({
                "assignmentId": (
                    "این مدیر دارای سابقه عضویت است؛ "
                    "انتقال مسئولیت الزامی است"
                )
            })

        revoked_count = (
            DepartmentInvitationService.revoke(
                assignment.pk,
                actor,
            )
        )

        assignment.status = "ended"
        assignment.ended_at = timezone.now()
        assignment.end_reason = reason

        try:
            assignment.full_clean()
        except ValidationError as error:
            raise StepValidationError(
                error.message_dict
            )

        assignment.save(
            update_fields=[
                "status",
                "ended_at",
                "end_reason",
                "updated_at",
            ]
        )

        Workflow.record_history(
            governance,
            8,
            "department_manager_cancelled",
            actor,
            notes=(
                f"assignment_id={assignment.pk}; "
                f"department_id={assignment.department_id}; "
                f"person_id={person.pk}; "
                f"revoked_invites={revoked_count}; "
                f"reason={reason}"
            ),
        )

        return {
            "success": True,
            "assignmentId": assignment.pk,
            "departmentId": assignment.department_id,
            "status": assignment.status,
            "revokedInvitations": revoked_count,
        }
