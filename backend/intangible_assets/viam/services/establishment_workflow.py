from django.db import transaction
from django.utils import timezone

from intangible_assets.viam_models import (
    EstablishmentRequest,
    EstablishmentStepData,
    VIAMStepHistory,
)


STEP_TITLES = {
    1: "ثبت درخواست تأسیس",
    2: "تعیین حامی اجرایی",
    3: "انتخاب مدل حکمرانی",
    4: "تعیین محل استقرار سازمانی",
    5: "تدوین منشور",
    6: "تشکیل کمیته",
    7: "تعیین مدیر IAM",
    8: "تعیین نمایندگان واحدها",
    9: "تعریف RACI اولیه",
    10: "تصویب مدل عملیاتی",
    11: "پیکربندی در پلتفرم",
    12: "آغاز پایلوت",
}

TOTAL_STEPS = len(STEP_TITLES)


class WorkflowError(Exception):
    def __init__(self, message, code="workflow_error"):
        self.message = message
        self.code = code
        super().__init__(message)


class EstablishmentWorkflow:

    @staticmethod
    def scoped_queryset(user):
        qs = EstablishmentRequest.objects.all()

        if not user.is_authenticated or not user.is_active:
            return qs.none()

        if user.role == "super_admin":
            return qs

        if not user.organization_id:
            return qs.none()

        qs = qs.filter(
            organization_id=user.organization_id
        )

        if user.role == "org_admin":
            return qs

        if user.role == "org_user":
            return qs.filter(created_by=user)

        return qs.none()

    @classmethod
    def get_locked_request(cls, request_id, user):
        governance = (
            cls.scoped_queryset(user)
            .select_for_update()
            .filter(pk=request_id)
            .first()
        )

        if governance is None:
            raise WorkflowError(
                "درخواست یافت نشد",
                "not_found",
            )

        return governance

    @staticmethod
    def ensure_can_manage(governance, user):
        if not governance.organization_id:
            raise WorkflowError(
                "سازمان درخواست مشخص نشده است",
                "organization_required",
            )

        if user.role != "org_admin":
            raise WorkflowError(
                "مجوز مدیریت مراحل را ندارید",
                "permission_denied",
            )

        if user.organization_id != governance.organization_id:
            raise WorkflowError(
                "دسترسی به این سازمان مجاز نیست",
                "permission_denied",
            )

        if governance.status != "draft":
            raise WorkflowError(
                "درخواست در وضعیت قابل ویرایش نیست",
                "invalid_status",
            )

    @staticmethod
    def get_progress(governance):
        completed = governance.step_records.filter(
            is_completed=True
        ).count()

        legacy_completed = max(
            0,
            min(TOTAL_STEPS - 1, governance.current_step - 1),
        )

        return {
            "total_steps": TOTAL_STEPS,
            "verified_completed_steps": completed,
            "verified_progress_percentage": round(
                completed / TOTAL_STEPS * 100
            ),
            "legacy_completed_steps": legacy_completed,
            "requires_reconciliation": (
                completed < legacy_completed
                or (
                    governance.status in [
                        "submitted", "approved", "active"
                    ]
                    and completed < TOTAL_STEPS
                )
                or governance.status not in [
                    "draft", "submitted", "approved",
                    "rejected", "active"
                ]
                or not governance.organization_id
            ),
        }

    @classmethod
    def get_steps(cls, governance):
        records = {
            record.step_number: record
            for record in governance.step_records.all()
        }

        steps = []

        for number, title in STEP_TITLES.items():
            record = records.get(number)
            verified = bool(
                record and record.is_completed
            )

            steps.append({
                "number": number,
                "title": title,
                "is_completed": verified,
                "legacy_completed": (
                    number < governance.current_step
                ),
                "is_current": (
                    number == governance.current_step
                    and governance.status == "draft"
                ),
                "data": record.payload if record else {},
                "completed_at": (
                    record.completed_at
                    if record else None
                ),
            })

        return steps

    @staticmethod
    def record_history(
        governance,
        step_number,
        action,
        user,
        notes="",
    ):
        return VIAMStepHistory.objects.create(
            governance=governance,
            step_number=step_number,
            step_title=STEP_TITLES[step_number],
            action_taken=action,
            completed_by=user,
            notes=notes,
        )

    @classmethod
    @transaction.atomic
    def save_step(cls, request_id, user, step_number, payload):
        governance = cls.get_locked_request(
            request_id, user
        )

        cls.ensure_can_manage(governance, user)

        if (
            type(step_number) is not int
            or step_number not in STEP_TITLES
        ):
            raise WorkflowError(
                "شماره مرحله نامعتبر است",
                "invalid_step",
            )

        if step_number != governance.current_step:
            raise WorkflowError(
                "شماره مرحله با مرحله جاری مطابقت ندارد",
                "step_conflict",
            )

        if not isinstance(payload, dict):
            raise WorkflowError(
                "ساختار اطلاعات مرحله نامعتبر است",
                "invalid_payload",
            )

        record, _ = (
            EstablishmentStepData.objects.get_or_create(
                governance=governance,
                step_number=step_number,
            )
        )

        if record.is_completed:
            raise WorkflowError(
                "مرحله قبلاً تکمیل شده است",
                "already_completed",
            )

        record.payload = payload
        record.save(
            update_fields=["payload", "updated_at"]
        )

        cls.record_history(
            governance,
            step_number,
            "step_saved",
            user,
        )

        return record


    @classmethod
    @transaction.atomic
    def complete_step(
        cls,
        request_id,
        user,
        step_number,
        payload,
    ):
        from .establishment_references import (
            validate_step_references,
        )

        governance = cls.get_locked_request(
            request_id,
            user,
        )

        cls.ensure_can_manage(governance, user)

        if (
            type(step_number) is not int
            or step_number not in STEP_TITLES
        ):
            raise WorkflowError(
                "شماره مرحله نامعتبر است",
                "invalid_step",
            )

        if step_number != governance.current_step:
            raise WorkflowError(
                "مرحله جاری تغییر کرده است",
                "step_conflict",
            )

        if governance.step_records.filter(
            step_number=step_number,
            is_completed=True,
        ).exists():
            raise WorkflowError(
                "این مرحله قبلاً تکمیل شده است",
                "already_completed",
            )

        # Previous stages must have documented completion.
        completed_previous = set(
            governance.step_records.filter(
                is_completed=True,
                step_number__lt=step_number,
            ).values_list("step_number", flat=True)
        )

        expected_previous = set(range(1, step_number))

        if completed_previous != expected_previous:
            raise WorkflowError(
                "اطلاعات مراحل قبلی نیازمند تطبیق است",
                "reconciliation_required",
            )

        # Step 1 is based on the authoritative request.
        if step_number == 1:
            payload = {
                "title": governance.title,
                "description": governance.description,
                "justification": governance.justification,
                "business_case": governance.business_case,
            }

        validated_payload = validate_step_references(
            governance,
            step_number,
            payload,
        )

        if step_number == 3:
            from .governance_engine import evaluate_for_request
            from .establishment_validators import StepValidationError

            recommendation = evaluate_for_request(
                governance,
                validated_payload["assessment"],
            )

            selected = next(
                item for item in recommendation["rankings"]
                if item["model"] == validated_payload["model"]
            )

            if not selected["eligible"]:
                raise StepValidationError({
                    "model": "مدل انتخابی با ساختار اعلام‌شده سازگار نیست"
                })

            validated_payload = {
                "model": validated_payload["model"],
                "assessment": recommendation["assessment"],
                "deploymentStrategy": validated_payload["deploymentStrategy"],
                "reason": validated_payload["reason"].strip(),
                "recommendation": recommendation,
                "modelOverride": (
                    validated_payload["model"]
                    != recommendation["recommended_model"]
                ),
                "deploymentOverride": (
                    validated_payload["deploymentStrategy"]
                    != recommendation["recommended_deployment"]
                ),
            }

        if step_number == 4:
            from .placement_engine import evaluate_for_request

            recommendation = evaluate_for_request(governance)

            fields = (
                "location",
                "independence",
                "reportingAuthority",
            )

            validated_payload = {
                **{
                    field: validated_payload[field]
                    for field in fields
                },
                "customLocation": (
                    validated_payload["customLocation"].strip()
                    if validated_payload["location"] == "other"
                    else ""
                ),
                "notes": validated_payload["notes"].strip(),
                "recommendation": recommendation,
                "overrides": [
                    field for field in fields
                    if validated_payload[field]
                    != recommendation[field]
                ],
                "bindingStatus": "conceptual",
            }

        if step_number == 5:
            from .charter_engine import finalize_charter

            validated_payload = finalize_charter(
                governance,
                validated_payload,
            )

        record, _ = (
            EstablishmentStepData.objects.update_or_create(
                governance=governance,
                step_number=step_number,
                defaults={
                    "payload": validated_payload,
                    "is_completed": True,
                    "completed_by": user,
                    "completed_at": timezone.now(),
                },
            )
        )

        cls.record_history(
            governance,
            step_number,
            "step_completed",
            user,
        )

        if step_number < TOTAL_STEPS:
            governance.current_step = step_number + 1
            governance.save(
                update_fields=["current_step"]
            )

        progress = cls.get_progress(governance)

        return {
            "request_id": governance.pk,
            "completed_step": record.step_number,
            "current_step": governance.current_step,
            "status": governance.status,
            "all_steps_completed": (
                progress["verified_completed_steps"]
                == TOTAL_STEPS
            ),
            "progress": progress,
        }


    @staticmethod
    def ensure_all_steps_completed(governance):
        completed = set(
            governance.step_records.filter(
                is_completed=True
            ).values_list("step_number", flat=True)
        )

        expected = set(range(1, TOTAL_STEPS + 1))

        if (
            completed != expected
            or governance.current_step != TOTAL_STEPS
        ):
            raise WorkflowError(
                "تمام مراحل استقرار باید تکمیل شوند",
                "incomplete_steps",
            )

    @staticmethod
    def ensure_can_review(governance, user):
        if user.role != "super_admin":
            raise WorkflowError(
                "مجوز بررسی نهایی درخواست را ندارید",
                "permission_denied",
            )

        if governance.status != "submitted":
            raise WorkflowError(
                "درخواست در انتظار بررسی نیست",
                "invalid_status",
            )

        if not governance.organization_id:
            raise WorkflowError(
                "سازمان درخواست مشخص نشده است",
                "organization_required",
            )

    @classmethod
    @transaction.atomic
    def submit(cls, request_id, user):
        governance = cls.get_locked_request(
            request_id, user
        )

        cls.ensure_can_manage(governance, user)
        cls.ensure_all_steps_completed(governance)

        governance.status = "submitted"
        governance.save(update_fields=["status"])

        cls.record_history(
            governance,
            TOTAL_STEPS,
            "request_submitted",
            user,
        )

        return governance

    @classmethod
    @transaction.atomic
    def approve(cls, request_id, user):
        governance = cls.get_locked_request(
            request_id, user
        )

        cls.ensure_can_review(governance, user)
        cls.ensure_all_steps_completed(governance)

        governance.status = "approved"
        governance.save(update_fields=["status"])

        cls.record_history(
            governance,
            TOTAL_STEPS,
            "request_approved",
            user,
        )

        return governance

    @classmethod
    @transaction.atomic
    def reject(cls, request_id, user, reason):
        governance = cls.get_locked_request(
            request_id, user
        )

        cls.ensure_can_review(governance, user)

        if (
            not isinstance(reason, str)
            or not reason.strip()
            or len(reason.strip()) > 4000
        ):
            raise WorkflowError(
                "دلیل معتبر رد درخواست الزامی است",
                "rejection_reason_required",
            )

        governance.status = "rejected"
        governance.save(update_fields=["status"])

        cls.record_history(
            governance,
            governance.current_step,
            "request_rejected",
            user,
            notes=reason.strip(),
        )

        return governance
