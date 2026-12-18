"""VIAM-01 organization and reference validation."""

from datetime import date

from django.contrib.auth import get_user_model

from accounts.models import Department

from intangible_assets.viam_models import (
    OrganizationalPerson,
    OperationalModel,
    TenantConfig,
    VIAMPilot,
)

from intangible_assets.viam_05_models import RACITemplate

from .establishment_validators import (
    StepValidationError,
    validate_step_payload,
    is_id,
)


def validate_step_references(governance, step_number, payload):

    payload = validate_step_payload(step_number, payload)

    organization_id = governance.organization_id

    if not organization_id:
        raise StepValidationError({
            "organization": "سازمان درخواست مشخص نشده است"
        })

    errors = {}

    users = get_user_model().objects.filter(
        organization_id=organization_id,
        is_active=True,
    )

    departments = Department.objects.filter(
        organization_id=organization_id,
    ).exclude(status="inactive")

    def check_user(field, value):
        if not is_id(value):
            errors[field] = "شناسه کاربر نامعتبر است"
            return

        user_id = int(value)

        if user_id > 9223372036854775807:
            errors[field] = "شناسه کاربر نامعتبر است"
            return

        if not users.filter(pk=user_id).exists():
            errors[field] = (
                "کاربر فعال متعلق به این سازمان یافت نشد"
            )

    def get_owned_record(queryset, field):
        value = payload.get(field)

        if not is_id(value):
            errors[field] = "شناسه نامعتبر است"
            return None

        record_id = int(value)

        if record_id > 9223372036854775807:
            errors[field] = "شناسه نامعتبر است"
            return None

        record = queryset.filter(pk=record_id).first()

        if record is None:
            errors[field] = (
                "رکورد معتبر متعلق به سازمان یافت نشد"
            )

        return record

    def compare(field, actual):
        if payload.get(field) != actual:
            errors[field] = (
                "اطلاعات با رکورد ذخیره‌شده مطابقت ندارد"
            )

    if step_number == 1:
        compare("title", governance.title)
        compare("description", governance.description)
        compare("justification", governance.justification)

    elif step_number == 2:
        sponsor = get_owned_record(
            OrganizationalPerson.objects.filter(
                organization_id=organization_id,
                is_active=True,
                affiliation_type="internal",
            ),
            "sponsorPersonId",
        )

        if sponsor is not None:
            if (
                not sponsor.full_name.strip()
                or not sponsor.position.strip()
            ):
                errors["sponsorPersonId"] = (
                    "اطلاعات هویتی و سمت حامی ناقص است"
                )
            else:
                payload = {
                    "schemaVersion": 2,
                    "sponsorPersonId": sponsor.pk,
                    "sponsorName": sponsor.full_name.strip(),
                    "position": sponsor.position.strip(),
                    "authorityLevel": payload["authorityLevel"],
                    "responsibilities": payload["responsibilities"],
                    "resourceCommitment": payload["resourceCommitment"],
                    "reportingCycle": payload["reportingCycle"],
                    "notes": payload["notes"].strip(),
                }

    elif step_number == 6:
        from .committee_validation import validate_committee

        payload = validate_committee(
            governance,
            payload,
        )

    elif step_number == 7:
        from .manager_engine import build_appointment

        payload = build_appointment(governance, payload)

    elif step_number == 8:
        from .organizational_structure_engine import (
            evaluate_for_request,
        )

        analysis = evaluate_for_request(governance)

        if not analysis["canComplete"]:
            raise StepValidationError({
                f"structure.{index}": item.get(
                    "message",
                    "ساختار یا انتصاب سازمانی نامعتبر است",
                )
                for index, item in enumerate(
                    analysis["errors"]
                )
            })

        submitted_ids = [
            int(item["id"])
            for item in payload["departments"]
        ]

        actual_ids = {
            item["id"]
            for item in analysis["departments"]
        }

        if (
            len(submitted_ids) != len(set(submitted_ids))
            or set(submitted_ids) != actual_ids
        ):
            raise StepValidationError({
                "departments": (
                    "فهرست واحدها تغییر کرده یا ناقص است؛ "
                    "ساختار سازمانی را مجدداً دریافت کنید"
                )
            })

        # Persist only server-generated authoritative data.
        payload = {
            "schemaVersion": 2,
            "engineVersion": analysis["engineVersion"],
            "generationMethod": analysis["generationMethod"],
            "governanceModel": analysis["governanceModel"],
            "departments": analysis["departments"],
            "summary": analysis["summary"],
            "warnings": analysis["warnings"],
            "raciCandidates": analysis["raciCandidates"],
            "activationStatus": "pending_approval",
        }

    elif step_number == 9:
        template = RACITemplate.objects.filter(
            organization_id=organization_id,
            is_active=True,
        ).first()

        if template is None:
            errors["matrix"] = "ماتریس سازمان یافت نشد"
        else:
            compare("businessType", template.business_type)
            compare("matrix", template.matrix)
            compare(
                "roleAssignments",
                template.role_assignments,
            )

        for role, user_id in payload["roleAssignments"].items():
            if user_id not in (None, ""):
                check_user(
                    f"roleAssignments.{role}",
                    user_id,
                )

    elif step_number == 10:
        model = get_owned_record(
            OperationalModel.objects.filter(
                created_by__organization_id=organization_id
            ),
            "modelId",
        )

        if model is not None:
            compare("processes", model.processes)
            compare("workflows", model.workflows)
            compare("kpis", model.kpis)

    elif step_number == 11:
        config = get_owned_record(
            TenantConfig.objects.filter(
                organization_id=organization_id
            ),
            "configId",
        )

        if config is not None:
            compare("tenantName", config.tenant_name)
            compare("modules", config.enabled_modules)

    elif step_number == 12:
        pilot = get_owned_record(
            VIAMPilot.objects.filter(
                created_by__organization_id=organization_id
            ),
            "pilotId",
        )

        try:
            start_date = date.fromisoformat(
                payload["startDate"]
            )

            if start_date.isoformat() != payload["startDate"]:
                raise ValueError()

        except (ValueError, TypeError):
            start_date = None
            errors["startDate"] = "تاریخ شروع نامعتبر است"

        if pilot is not None:
            compare("scope", pilot.scope)
            compare("departments", pilot.departments)
            compare(
                "targetAssets",
                pilot.asset_count_target,
            )

            if start_date != pilot.start_date:
                errors["startDate"] = (
                    "تاریخ با پایلوت ذخیره‌شده مطابقت ندارد"
                )

            if pilot.start_date and pilot.end_date:
                duration_days = (
                    pilot.end_date - pilot.start_date
                ).days

                if duration_days != payload["duration"] * 7:
                    errors["duration"] = (
                        "مدت پایلوت مطابقت ندارد"
                    )
            else:
                errors["duration"] = (
                    "زمان‌بندی پایلوت ناقص است"
                )

    if errors:
        raise StepValidationError(errors)

    return payload
