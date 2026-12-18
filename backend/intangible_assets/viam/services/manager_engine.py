"""VIAM-01 rule-based manager appointment engine."""

from datetime import date

from ...viam_models import OrganizationalPerson
from .establishment_validators import StepValidationError

from .charter_engine import (
    GOVERNANCE,
    DEPLOYMENT,
    INDEPENDENCE,
    REPORTING,
    CYCLES,
    COMMITMENT,
    SCOPES,
    MATURITY,
)

ENGINE_VERSION = "1.0.0"

APPOINTMENT_TYPES = {
    "full_time": "تمام‌وقت",
    "part_time": "پاره‌وقت",
    "concurrent": "مسئولیت هم‌زمان",
}

GOAL_DUTIES = {
    "registry": "راهبری شناسایی، ثبت و به‌روزرسانی دارایی‌های نامشهود",
    "valuation": "هماهنگی ارزش‌گذاری و گردآوری مستندات موردنیاز",
    "protection": "پیگیری حفاظت از دارایی‌ها و حقوق مالکیت فکری",
    "development": "هماهنگی برنامه‌های توسعه و بهره‌برداری از دارایی‌ها",
    "enterprise_value": "پایش نقش دارایی‌های نامشهود در خلق ارزش سازمان",
}

DRIVER_DUTIES = {
    "discovery": "هماهنگی شناسایی نظام‌مند دارایی‌های نامشهود",
    "valuation": GOAL_DUTIES["valuation"],
    "knowledge": "هماهنگی استخراج، مستندسازی و حفظ دانش سازمانی",
    "protection": GOAL_DUTIES["protection"],
    "commercialization": "پیگیری فرصت‌های بهره‌برداری اقتصادی از دارایی‌ها",
    "strategy": "همسوسازی برنامه‌های مدیریت دارایی با راهبرد سازمان",
}

MODEL_DUTIES = {
    "centralized": "هماهنگی اجرای فرآیندها از طریق هسته مرکزی VIAM",
    "network": "هماهنگی شبکه نمایندگان و تسهیل همکاری فرابخشی",
    "federal": "هماهنگی بخش‌های مستقل در چارچوب سیاست‌های مشترک",
    "hybrid": "هماهنگی اجرای توزیع‌شده در چارچوب نظارت مرکزی",
}


def get_context(governance):
    records = {
        record.step_number: record.payload
        for record in governance.step_records.filter(
            step_number__in=range(1, 7),
            is_completed=True,
        )
    }

    if set(records) != set(range(1, 7)):
        raise StepValidationError({
            "manager": "تکمیل مستند شش مرحله قبلی الزامی است"
        })

    if not all(isinstance(v, dict) for v in records.values()):
        raise StepValidationError({
            "manager": "ساختار اطلاعات مراحل قبلی نامعتبر است"
        })

    return records


def build_profile(governance):
    records = get_context(governance)

    business = records[1].get("business_case") or {}
    sponsor = records[2]
    governance_model = records[3]
    placement = records[4]
    charter = records[5]
    committee = records[6]

    try:
        model = governance_model["model"]

        duties = [
            "برنامه‌ریزی و هماهنگی فعالیت‌های اجرایی VIAM",
            "پیگیری اجرای مصوبات کمیته راهبری",
            "هماهنگی نمایندگان واحدهای سازمانی پس از معرفی آنان",
            "پایش پیشرفت استقرار و گزارش موانع اجرایی",
            "رعایت محرمانگی و مستندسازی فعالیت‌ها",
            MODEL_DUTIES[model],
        ]

        duties.extend(
            GOAL_DUTIES[goal]
            for goal in business["goals"]
        )

        duties.extend(
            DRIVER_DUTIES[driver]
            for driver in business["drivers"]
        )

        duties = list(dict.fromkeys(duties))

        profile = {
            "engineVersion": ENGINE_VERSION,
            "generationMethod": "rule_based",
            "organizationName": governance.organization.name,
            "roleTitle": "مدیر واحد مجازی مدیریت دارایی‌های نامشهود",
            "governanceModel": model,
            "governanceLabel": GOVERNANCE[model][0],
            "deploymentStrategy": DEPLOYMENT[
                governance_model["deploymentStrategy"]
            ],
            "scope": SCOPES[business["scope"]],
            "maturityPriority": MATURITY[business["maturity"]],
            "mission": charter["mission"],
            "sponsorName": sponsor["sponsorName"],
            "sponsorPersonId": sponsor.get("sponsorPersonId"),
            "reportingAuthority": REPORTING[
                placement["reportingAuthority"]
            ],
            "reportingCycle": CYCLES[sponsor["reportingCycle"]],
            "committeeName": committee["committeeName"],
            "committeeMeetingFrequency": committee["meetingFrequency"],
            "duties": duties,
            "authorities": [
                INDEPENDENCE[placement["independence"]],
                "درخواست اطلاعات موردنیاز در حدود مجوزهای مصوب",
                "هماهنگی فعالیت‌ها با نمایندگان واحدهای سازمانی",
                "ارائه پیشنهاد و گزارش به مراجع تصمیم‌گیر",
            ],
            "restrictions": [
                "عدم ایجاد تعهد مالی خارج از اختیارات مصوب",
                "عدم انتقال مالکیت یا واگذاری حقوق بدون مجوز",
                "عدم اعطای خودکار دسترسی به اطلاعات یا سامانه",
                "الزام اعلام و مدیریت تعارض منافع",
            ],
            "organizationCommitments": [
                COMMITMENT[sponsor["resourceCommitment"]],
                "فراهم‌سازی همکاری واحدها در چارچوب مصوبات سازمان",
                "تعیین دسترسی‌های لازم از طریق فرآیند مجاز",
                "اختصاص ظرفیت زمانی مصوب به مسئولیت مدیر IAM",
            ],
            "warnings": [],
        }

        if sponsor["resourceCommitment"] != "approved":
            profile["warnings"].append(
                "تعهد تأمین منابع هنوز قطعی نشده است"
            )

    except (KeyError, TypeError, AttributeError):
        raise StepValidationError({
            "manager": "اطلاعات مراحل قبلی ناقص یا نیازمند بازبینی است"
        })

    return profile


def validate_appointment_input(payload, require_acceptance=True):
    errors = {}

    person_id = payload.get("managerPersonId")

    if (
        type(person_id) is not int
        or not 0 < person_id <= 9223372036854775807
    ):
        errors["managerPersonId"] = "شخص سازمانی معتبر انتخاب کنید"

    appointment_type = payload.get("appointmentType")

    if (
        not isinstance(appointment_type, str)
        or appointment_type not in APPOINTMENT_TYPES
    ):
        errors["appointmentType"] = "نوع انتصاب نامعتبر است"

    hours = payload.get("weeklyHours")

    if type(hours) is not int or not 1 <= hours <= 48:
        errors["weeklyHours"] = "ظرفیت زمانی باید بین ۱ تا ۴۸ ساعت باشد"

    try:
        start_date = date.fromisoformat(payload.get("startDate"))

        if start_date.isoformat() != payload["startDate"]:
            raise ValueError()

    except (ValueError, TypeError):
        errors["startDate"] = "تاریخ پیشنهادی شروع نامعتبر است"

    if require_acceptance and payload.get("accepted") is not True:
        errors["accepted"] = "تأیید سند انتصاب الزامی است"

    if errors:
        raise StepValidationError(errors)


def build_appointment(governance, payload, require_acceptance=True):

    if not isinstance(payload, dict):
        raise StepValidationError({
            "manager": "ساختار اطلاعات انتصاب نامعتبر است"
        })

    validate_appointment_input(payload, require_acceptance)

    profile = build_profile(governance)

    person = OrganizationalPerson.objects.filter(
        pk=payload["managerPersonId"],
        organization_id=governance.organization_id,
        is_active=True,
        affiliation_type="internal",
    ).first()

    if person is None:
        raise StepValidationError({
            "managerPersonId": "شخص فعال درون‌سازمانی یافت نشد"
        })

    if not person.full_name.strip() or not person.position.strip():
        raise StepValidationError({
            "managerPersonId": "اطلاعات هویتی شخص ناقص است"
        })

    records = get_context(governance)

    committee_roles = [
        item["role"]
        for item in records[6].get("assignments", [])
        if item.get("personId") == person.pk
    ]

    warnings = list(profile["warnings"])

    if person.pk == profile["sponsorPersonId"]:
        warnings.append(
            "مدیر IAM و حامی اجرایی یک شخص هستند؛ "
            "تفکیک نظارت و اجرا باید بررسی شود"
        )

    if "chair" in committee_roles:
        warnings.append(
            "مدیر IAM هم‌زمان رئیس کمیته است؛ "
            "مدیریت تعارض منافع ضروری است"
        )

    return {
        "schemaVersion": 2,
        "managerPersonId": person.pk,
        "managerName": person.full_name.strip(),
        "position": person.position.strip(),
        "appointmentType": payload["appointmentType"],
        "appointmentTypeLabel": APPOINTMENT_TYPES[
            payload["appointmentType"]
        ],
        "weeklyHours": payload["weeklyHours"],
        "startDate": payload["startDate"],
        "committeeRoles": committee_roles,
        "documentTitle": "پیش‌نویس حکم انتصاب و شرح وظایف مدیر IAM",
        "profile": profile,
        "warnings": warnings,
        "activationStatus": "pending_approval",
        "documentStatus": (
            "confirmed_for_establishment"
            if require_acceptance
            else "draft"
        ),
        "accepted": require_acceptance,
    }
