"""VIAM Adaptive Organizational Placement."""

ENGINE_VERSION = "1.0.0"

MODEL_LABELS = {
    "centralized": "متمرکز",
    "network": "شبکه‌ای",
    "federal": "فدرال",
    "hybrid": "ترکیبی",
    "staged": "مرحله‌ای (نسخه قدیمی)",
}


def evaluate_placement(model, business_case=None, sponsor=None):
    business_case = business_case or {}
    sponsor = sponsor or {}

    location = "ceo"
    independence = "semi"
    reporting = "executive"

    reasons = []
    risks = []

    if model == "centralized":
        reasons.append(
            "مدل متمرکز به مرجع راهبری مشخص "
            "و مسیر تصمیم‌گیری کوتاه نیاز دارد."
        )

    elif model == "network":
        location = "strategy"
        independence = "independent"

        reasons.append(
            "مدل شبکه‌ای به استقلال عملکردی "
            "و هماهنگی فرابخشی نیاز دارد."
        )

    elif model == "federal":
        independence = "independent"

        reasons.append(
            "مدل فدرال به راهبری مرکزی و "
            "حفظ اختیارات بخش‌های مستقل نیاز دارد."
        )

    elif model == "hybrid":
        reasons.append(
            "مدل ترکیبی به سیاست‌گذاری مرکزی "
            "و استقلال نسبی در اجرای فرآیندها نیاز دارد."
        )

    else:
        risks.append(
            "مدل حکمرانی قبلی نیازمند بازبینی است."
        )

    if (
        sponsor.get("authorityLevel") == "executive"
        and "oversight" in sponsor.get("responsibilities", [])
    ):
        reporting = "sponsor"

        reasons.append(
            "حامی اجرایی دارای سطح اختیار عالی "
            "و مسئولیت نظارتی اعلام شده است."
        )

    if sponsor.get("resourceCommitment") != "approved":
        risks.append(
            "تعهد قطعی منابع هنوز ثبت نشده است."
        )

    if business_case.get("scope") == "enterprise":
        reasons.append(
            "دامنه استقرار سازمانی مستلزم "
            "هماهنگی فرابخشی است."
        )

    if business_case.get("maturity") in ("none", "informal"):
        risks.append(
            "حدود استقلال و اختیارات باید "
            "در منشور مرحله پنجم تصریح شوند."
        )

    return {
        "engine_version": ENGINE_VERSION,
        "governance_model": model,
        "governance_label": MODEL_LABELS.get(
            model, "نامشخص"
        ),
        "location": location,
        "independence": independence,
        "reportingAuthority": reporting,
        "reasons": reasons,
        "risks": risks,
    }


def evaluate_for_request(governance):
    records = {
        record.step_number: record.payload
        for record in governance.step_records.filter(
            step_number__in=[1, 2, 3],
            is_completed=True,
        )
    }

    return evaluate_placement(
        model=records.get(3, {}).get("model"),
        business_case=records.get(1, {}).get("business_case"),
        sponsor=records.get(2, {}),
    )
