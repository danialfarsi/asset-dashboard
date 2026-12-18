"""Rule-based organizational structure analysis for VIAM Step 8."""

from django.core.exceptions import ValidationError
from django.utils import timezone

from accounts.models import Department

from ...viam_models import DepartmentManagerAssignment
from .establishment_validators import StepValidationError


ENGINE_VERSION = "1.0.0"
CURRENT_STATUSES = ("pending", "active")


def evaluate_for_request(governance):

    if not governance.organization_id:
        raise StepValidationError({
            "organization": "سازمان پرونده مشخص نیست"
        })

    records = dict(
        governance.step_records.filter(
            is_completed=True,
            step_number__lt=8,
        ).values_list("step_number", "payload")
    )

    if set(records) != set(range(1, 8)):
        raise StepValidationError({
            "previousSteps": "هفت مرحله قبلی باید تکمیل شده باشند"
        })

    departments = list(
        Department.objects.filter(
            organization_id=governance.organization_id,
            status__in=["pending", "active"],
        ).order_by("id")
    )

    assignments = list(
        DepartmentManagerAssignment.objects.filter(
            governance=governance,
            status__in=CURRENT_STATUSES,
        ).select_related(
            "department",
            "person",
            "person__user_account",
            "governance",
        ).prefetch_related("invitations")
    )

    errors = []
    warnings = []
    units = []
    seen_persons = set()

    assignments_by_department = {}

    for assignment in assignments:
        assignments_by_department.setdefault(
            assignment.department_id, []
        ).append(assignment)

    if not departments:
        errors.append({
            "code": "no_departments",
            "message": "حداقل یک واحد سازمانی معرفی کنید",
        })

    department_ids = {d.pk for d in departments}

    for assignment in assignments:
        if assignment.department_id not in department_ids:
            errors.append({
                "code": "invalid_department_assignment",
                "assignmentId": assignment.pk,
                "message": "انتصاب به واحد معتبر سازمان تعلق ندارد",
            })

    now = timezone.now()

    for department in departments:

        current = assignments_by_department.get(
            department.pk, []
        )

        unit = {
            "id": department.pk,
            "name": department.name,
            "code": department.code,
            "status": department.status,
            "manager": None,
            "assignmentId": None,
            "membershipStatus": "not_appointed",
        }

        if len(current) != 1:
            errors.append({
                "code": (
                    "missing_manager"
                    if not current
                    else "duplicate_assignment"
                ),
                "departmentId": department.pk,
                "message": (
                    f"واحد {department.name} باید دقیقاً "
                    "یک مدیر منصوب‌شده داشته باشد"
                ),
            })

            units.append(unit)
            continue

        assignment = current[0]
        person = assignment.person

        try:
            assignment.clean()
        except ValidationError as exc:
            errors.append({
                "code": "invalid_assignment",
                "departmentId": department.pk,
                "details": exc.message_dict,
            })

            units.append(unit)
            continue

        if person.pk in seen_persons:
            errors.append({
                "code": "duplicate_manager",
                "personId": person.pk,
                "message": "یک شخص برای چند واحد منصوب شده است",
            })

        seen_persons.add(person.pk)

        if person.user_account_id:
            membership_status = "registered"
        else:
            invitations = sorted(
                assignment.invitations.all(),
                key=lambda item: (
                    item.issued_at, item.pk
                ),
                reverse=True,
            )

            invitation = (
                invitations[0] if invitations else None
            )

            if invitation is None:
                membership_status = "not_invited"

            elif invitation.status == "pending":
                membership_status = (
                    "invited"
                    if invitation.expires_at > now
                    else "expired"
                )

            elif invitation.status == "accepted":
                membership_status = "inconsistent"

                warnings.append({
                    "code": "membership_inconsistent",
                    "departmentId": department.pk,
                    "message": (
                        "دعوت پذیرفته شده اما حساب شخص "
                        "در دسترس نیست"
                    ),
                })

            else:
                membership_status = invitation.status

        unit.update({
            "assignmentId": assignment.pk,
            "manager": {
                "personId": person.pk,
                "fullName": person.full_name,
                "position": person.position,
                "hasAccount": bool(person.user_account_id),
            },
            "membershipStatus": membership_status,
        })

        units.append(unit)

    governance_model = records[3].get("model")
    unit_count = len(units)

    if (
        governance_model in ("network", "federal", "hybrid")
        and unit_count < 2
    ):
        warnings.append({
            "code": "limited_distributed_structure",
            "message": (
                "تعداد واحدهای معرفی‌شده برای توزیع "
                "مسئولیت محدود است؛ مدل حکمرانی بازبینی شود"
            ),
        })

    if governance_model == "federal":
        warnings.append({
            "code": "federal_autonomy_review",
            "message": (
                "استقلال تصمیم‌گیری واحدها باید جداگانه "
                "بررسی شود؛ تعداد واحدها کافی نیست"
            ),
        })

    if governance_model not in (
        "centralized", "network", "federal", "hybrid"
    ):
        warnings.append({
            "code": "unknown_governance_model",
            "message": "مدل حکمرانی نیازمند بازبینی است",
        })

    appointed = sum(
        unit["manager"] is not None
        for unit in units
    )

    registered = sum(
        unit["membershipStatus"] == "registered"
        for unit in units
    )

    invited = sum(
        unit["membershipStatus"] == "invited"
        for unit in units
    )

    return {
        "engineVersion": ENGINE_VERSION,
        "generationMethod": "rule_based",
        "governanceModel": governance_model,
        "canComplete": not errors,
        "errors": errors,
        "warnings": warnings,
        "summary": {
            "departmentCount": unit_count,
            "appointedCount": appointed,
            "registeredCount": registered,
            "invitedCount": invited,
            "unregisteredManagers": appointed - registered,
            "appointmentCoverage": (
                round(appointed / unit_count * 100, 2)
                if unit_count else 0
            ),
            "membershipCoverage": (
                round(registered / appointed * 100, 2)
                if appointed else 0
            ),
        },
        "departments": units,
        "raciCandidates": [
            {
                "departmentId": unit["id"],
                "departmentName": unit["name"],
                "personId": unit["manager"]["personId"],
                "fullName": unit["manager"]["fullName"],
                "position": unit["manager"]["position"],
            }
            for unit in units
            if unit["manager"] is not None
        ],
    }
