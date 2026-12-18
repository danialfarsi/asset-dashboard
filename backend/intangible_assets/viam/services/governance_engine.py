"""VIAM Adaptive Governance Engine — VAGE."""

from .establishment_validators import StepValidationError

ENGINE_VERSION = "1.0.0"

DIMENSIONS = (
    "decisionCentralization",
    "autonomy",
    "distribution",
    "expertise",
    "control",
)

MODEL_PROFILES = {
    "centralized": {
        "decisionCentralization": 3,
        "autonomy": 1,
        "distribution": 1,
        "expertise": 1,
        "control": 3,
    },
    "network": {
        "decisionCentralization": 1,
        "autonomy": 2,
        "distribution": 3,
        "expertise": 3,
        "control": 1,
    },
    "federal": {
        "decisionCentralization": 1,
        "autonomy": 3,
        "distribution": 3,
        "expertise": 3,
        "control": 2,
    },
    "hybrid": {
        "decisionCentralization": 2,
        "autonomy": 2,
        "distribution": 2,
        "expertise": 2,
        "control": 3,
    },
}

WEIGHTS = {
    "decisionCentralization": 25,
    "autonomy": 25,
    "distribution": 10,
    "expertise": 20,
    "control": 20,
}

LABELS = {
    "centralized": "متمرکز",
    "network": "شبکه‌ای",
    "federal": "فدرال",
    "hybrid": "ترکیبی",
}

EXPLANATIONS = {
    "centralized": (
        "تمرکز سیاست‌گذاری، هماهنگی و تأیید فعالیت‌ها "
        "در هسته مرکزی VIAM."
    ),
    "network": (
        "اجرای مشارکتی توسط بخش‌های سازمان "
        "با هماهنگی هسته مرکزی VIAM."
    ),
    "federal": (
        "تفویض اختیارات به بخش‌های مستقل "
        "در چارچوب سیاست‌های مشترک."
    ),
    "hybrid": (
        "سیاست‌گذاری و کنترل مرکزی همراه با "
        "اجرای توزیع‌شده و تفویض اختیار."
    ),
}


def validate_assessment(assessment):
    if not isinstance(assessment, dict):
        raise StepValidationError({
            "assessment": "اطلاعات ارزیابی نامعتبر است"
        })

    errors = {}

    for field in DIMENSIONS:
        value = assessment.get(field)

        if type(value) is not int or value not in (1, 2, 3):
            errors[field] = "یکی از سطوح معتبر را انتخاب کنید"

    if assessment.get("legalStructure") not in (
        "single", "group"
    ):
        errors["legalStructure"] = "ساختار حقوقی نامعتبر است"

    if errors:
        raise StepValidationError(errors)

    return {
        **{field: assessment[field] for field in DIMENSIONS},
        "legalStructure": assessment["legalStructure"],
    }


def evaluate_governance(
    assessment,
    business_case=None,
    sponsor=None,
):
    assessment = validate_assessment(assessment)

    business_case = business_case or {}
    sponsor = sponsor or {}

    if not isinstance(business_case, dict):
        business_case = {}

    if not isinstance(sponsor, dict):
        sponsor = {}

    results = []

    for model, profile in MODEL_PROFILES.items():

        distance = sum(
            WEIGHTS[field] *
            abs(assessment[field] - profile[field]) / 2
            for field in DIMENSIONS
        )

        score = 100 - distance

        eligible = True
        limitations = []

        if model == "federal":

            if assessment["legalStructure"] != "group":
                eligible = False
                limitations.append(
                    "ساختار حقوقی مستقل برای مدل فدرال "
                    "در نسخه فعلی تعریف نشده است."
                )

            if assessment["autonomy"] == 1:
                eligible = False
                limitations.append(
                    "استقلال بخش‌ها برای حکمرانی فدرال محدود است."
                )

        if model in ("network", "federal"):
            if assessment["expertise"] == 1:
                score -= 15
                limitations.append(
                    "ظرفیت کارشناسی محدود، اجرای توزیع‌شده "
                    "را دشوار می‌کند."
                )

        if model == "network" and assessment["control"] == 3:
            score -= 10
            limitations.append(
                "نیاز زیاد به کنترل مرکزی مستلزم "
                "سازوکارهای نظارتی تکمیلی است."
            )

        results.append({
            "model": model,
            "label": LABELS[model],
            "score": round(max(0, min(100, score))),
            "eligible": eligible,
            "explanation": EXPLANATIONS[model],
            "limitations": limitations,
        })

    results.sort(
        key=lambda item: (
            item["eligible"],
            item["score"],
        ),
        reverse=True,
    )

    maturity = business_case.get("maturity")
    scope = business_case.get("scope")
    commitment = sponsor.get("resourceCommitment")

    risks = []

    if commitment != "approved":
        risks.append(
            "تعهد قطعی تأمین منابع ثبت نشده است."
        )

    if assessment["expertise"] == 1:
        risks.append(
            "تقویت ظرفیت کارشناسی پیش از توسعه "
            "دامنه استقرار ضروری است."
        )

    if maturity not in (
        "none", "informal", "partial", "formal"
    ):
        risks.append(
            "اطلاعات وضعیت موجود سازمان کامل نیست."
        )

    if (
        maturity in ("none", "informal")
        or scope == "pilot"
        or commitment != "approved"
        or assessment["expertise"] == 1
    ):
        deployment = "pilot_first"

    elif maturity == "formal":
        deployment = "integration"

    else:
        deployment = "phased"

    eligible_results = [
        item for item in results if item["eligible"]
    ]

    tied_models = [
        item["model"]
        for item in eligible_results
        if item["score"] == eligible_results[0]["score"]
    ]

    if len(tied_models) > 1:
        risks.append(
            "چند مدل امتیاز یکسان دارند؛ "
            "انتخاب نهایی نیازمند بررسی مدیریتی است."
        )

    return {
        "engine_version": ENGINE_VERSION,
        "assessment": assessment,
        "recommended_model": eligible_results[0]["model"],
        "tied_models": tied_models,
        "recommended_deployment": deployment,
        "rankings": results,
        "risks": risks,
        "context": {
            "maturity": maturity,
            "scope": scope,
            "resource_commitment": commitment,
        },
    }


def evaluate_for_request(governance, assessment):
    sponsor_record = governance.step_records.filter(
        step_number=2,
        is_completed=True,
    ).first()

    return evaluate_governance(
        assessment=assessment,
        business_case=governance.business_case,
        sponsor=(
            sponsor_record.payload
            if sponsor_record else {}
        ),
    )
