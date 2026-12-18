from .establishment_validators import StepValidationError


ENGINE_VERSION = "1.0.0"

PROFILES = {
    "centralized": {
        "minimum_voters": 3,
        "voting_rule": "majority",
        "description": "هسته مدیریتی متمرکز با متخصصان کلیدی",
    },
    "network": {
        "minimum_voters": 5,
        "voting_rule": "majority",
        "description": "ساختار مشارکتی با تخصص‌های متنوع",
    },
    "federal": {
        "minimum_voters": 5,
        "voting_rule": "two_thirds",
        "description": "هسته راهبری و مشارکت بخش‌های مستقل",
    },
    "hybrid": {
        "minimum_voters": 5,
        "voting_rule": "majority",
        "description": "هسته مرکزی همراه با مشارکت اجرایی",
    },
}

SPECIALTIES = {
    "strategy": "راهبرد و توسعه کسب‌وکار",
    "finance": "مالی و ارزش‌گذاری",
    "legal": "حقوقی و مالکیت فکری",
    "knowledge": "مدیریت دانش",
    "technology": "فناوری و نوآوری",
    "operations": "عملیات و فرآیندهای سازمانی",
}

GOAL_RULES = {
    "registry": ["operations", "knowledge"],
    "valuation": ["finance"],
    "protection": ["legal"],
    "development": ["technology", "strategy"],
    "enterprise_value": ["finance", "strategy"],
}

DRIVER_RULES = {
    "discovery": ["knowledge", "operations"],
    "valuation": ["finance"],
    "knowledge": ["knowledge"],
    "protection": ["legal"],
    "commercialization": ["finance", "strategy"],
    "strategy": ["strategy"],
}


def build_recommendation(records):

    if not all(
        isinstance(records.get(n), dict)
        for n in range(1, 6)
    ):
        raise StepValidationError({
            "committee": "پنج مرحله قبلی باید تکمیل شده باشند"
        })

    business = records[1].get("business_case") or {}
    sponsor = records[2]
    governance = records[3]
    placement = records[4]
    charter = records[5]

    model = governance.get("model")

    if model not in PROFILES:
        raise StepValidationError({
            "committee": "مدل حکمرانی نیازمند بازبینی است"
        })

    profile = PROFILES[model]

    specialties = {
        "strategy": ["راهبری اهداف واحد"]
    }

    def add_specialty(code, reason):
        reasons = specialties.setdefault(code, [])

        if reason not in reasons:
            reasons.append(reason)

    for goal in business.get("goals", []):
        for code in GOAL_RULES.get(goal, []):
            add_specialty(code, f"هدف تأسیس: {goal}")

    for driver in business.get("drivers", []):
        for code in DRIVER_RULES.get(driver, []):
            add_specialty(code, f"انگیزه تأسیس: {driver}")

    risks = []

    if business.get("maturity") in ("none", "informal"):
        risks.append(
            "ساختار کمیته در دوره آغازین ساده نگه داشته شود"
        )

    if sponsor.get("resourceCommitment") != "approved":
        risks.append(
            "تعهد تامین منابع نیازمند پیگیری است"
        )

    if model in ("network", "federal", "hybrid"):
        risks.append(
            "تطبیق نمایندگان با واحدهای واقعی در مرحله هشتم انجام شود"
        )

    frequency = charter.get("meeting_frequency")

    if frequency not in (
        "ماهانه", "فصلی", "شش‌ماهه"
    ):
        raise StepValidationError({
            "committee": "دوره جلسات منشور معتبر نیست"
        })

    reporting = placement.get("reportingAuthority")

    if reporting not in (
        "executive", "sponsor", "committee", "host"
    ):
        raise StepValidationError({
            "committee": "مرجع پاسخ‌گویی مشخص نیست"
        })

    return {
        "engine_version": ENGINE_VERSION,
        "generation_method": "rule_based",
        "committeeName": (
            "کمیته راهبری مدیریت دارایی‌های نامشهود"
        ),
        "governanceModel": model,
        "description": profile["description"],
        "recommendedChair": {
            "personId": sponsor.get("sponsorPersonId"),
            "name": sponsor.get("sponsorName"),
            "position": sponsor.get("position"),
        },
        "recommendedMinimumVoters": (
            profile["minimum_voters"]
        ),
        "votingRule": profile["voting_rule"],
        "quorumRule": "absolute_majority",
        "meetingFrequency": frequency,
        "reportingAuthority": reporting,
        "specialties": [
            {
                "code": code,
                "label": SPECIALTIES[code],
                "reasons": reasons,
            }
            for code, reasons in specialties.items()
        ],
        "policies": {
            "conflictOfInterest": True,
            "confidentiality": True,
            "decisionDocumentation": True,
            "escalationOutsideAuthority": True,
        },
        "risks": risks,
        "activationStatus": "pending_approval",
    }


def evaluate_for_request(governance):

    records = {
        record.step_number: record.payload
        for record in governance.step_records.filter(
            step_number__in=range(1, 6),
            is_completed=True,
        )
    }

    return build_recommendation(records)


def calculate_quorum(voters):

    if type(voters) is not int or voters < 1:
        raise ValueError("Invalid voter count")

    return voters // 2 + 1


def required_votes(eligible_present, voting_rule):

    if (
        type(eligible_present) is not int
        or eligible_present < 1
    ):
        raise ValueError("Invalid attendance count")

    if voting_rule == "majority":
        return eligible_present // 2 + 1

    if voting_rule == "two_thirds":
        return (2 * eligible_present + 2) // 3

    if voting_rule == "consensus":
        return eligible_present

    raise ValueError("Invalid voting rule")
