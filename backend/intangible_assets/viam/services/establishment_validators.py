"""VIAM-01 establishment payload validation."""


class StepValidationError(ValueError):
    def __init__(self, errors):
        self.errors = errors
        super().__init__("Invalid establishment step payload")


GOVERNANCE_MODELS = {
    "centralized",
    "network",
    "staged",
    "federal",
    "hybrid",
}

ORGANIZATIONAL_LOCATIONS = {
    "tech",
    "strategy",
    "research",
    "ceo",
    "committee",
    "other",
}


def is_text(value):
    return isinstance(value, str) and bool(value.strip())


def is_id(value):
    if type(value) is int:
        return value > 0

    return (
        isinstance(value, str)
        and value.isascii()
        and value.isdigit()
        and len(value) <= 19
        and int(value) > 0
    )


def is_positive_integer(value):
    return type(value) is int and value > 0


def is_nonempty_list(value):
    return isinstance(value, list) and bool(value)


def is_text_list(value):
    return (
        is_nonempty_list(value)
        and all(is_text(item) for item in value)
    )


def validate_step_payload(step_number, payload):
    if type(step_number) is not int or not 1 <= step_number <= 12:
        raise StepValidationError({
            "step_number": "شماره مرحله نامعتبر است"
        })

    if not isinstance(payload, dict):
        raise StepValidationError({
            "payload": "ساختار اطلاعات نامعتبر است"
        })

    errors = {}

    def require(field, validator, message):
        if not validator(payload.get(field)):
            errors[field] = message

    if step_number == 1:
        for field in ("title", "description", "justification"):
            require(field, is_text, "این فیلد الزامی است")

    elif step_number == 2:
        require(
            "sponsorPersonId", is_id,
            "شخص سازمانی معتبر برای حامی اجرایی انتخاب کنید"
        )

        require(
            "authorityLevel",
            lambda v: isinstance(v, str) and v in {
                "executive", "deputy", "delegated"
            },
            "سطح اختیارات نامعتبر است"
        )

        allowed_responsibilities = {
            "strategy",
            "resources",
            "coordination",
            "oversight",
            "committee"
        }

        require(
            "responsibilities",
            lambda v: (
                isinstance(v, list)
                and bool(v)
                and all(
                    isinstance(i, str)
                    and i in allowed_responsibilities
                    for i in v
                )
                and len(v) == len(set(v))
            ),
            "مسئولیت‌های حامی اجرایی را مشخص کنید"
        )

        require(
            "resourceCommitment",
            lambda v: isinstance(v, str) and v in {
                "approved", "conditional", "pending"
            },
            "وضعیت تعهد تأمین منابع نامعتبر است"
        )

        require(
            "reportingCycle",
            lambda v: isinstance(v, str) and v in {
                "monthly", "quarterly", "semiannual"
            },
            "دوره گزارش‌دهی نامعتبر است"
        )

        require(
            "notes",
            lambda v: isinstance(v, str) and len(v) <= 4000,
            "توضیحات تکمیلی نامعتبر است"
        )

    elif step_number == 3:
        require(
            "model",
            lambda v: isinstance(v, str) and v in GOVERNANCE_MODELS,
            "مدل حکمرانی نامعتبر است"
        )

        from .governance_engine import validate_assessment

        validate_assessment(payload.get("assessment"))

        require(
            "model",
            lambda v: isinstance(v, str) and v in {
                "centralized", "network", "federal", "hybrid"
            },
            "مدل حکمرانی نامعتبر است"
        )

        require(
            "deploymentStrategy",
            lambda v: isinstance(v, str) and v in {
                "pilot_first", "phased", "integration"
            },
            "راهبرد استقرار نامعتبر است"
        )

        require(
            "reason",
            lambda v: is_text(v) and len(v.strip()) <= 4000,
            "دلیل تصمیم نهایی الزامی است"
        )

    elif step_number == 4:
        require(
            "location",
            lambda v: isinstance(v, str) and v in ORGANIZATIONAL_LOCATIONS,
            "محل استقرار نامعتبر است"
        )

        require(
            "independence",
            lambda v: isinstance(v, str) and v in {
                "independent", "semi", "dependent"
            },
            "سطح استقلال عملکردی الزامی است"
        )

        require(
            "reportingAuthority",
            lambda v: isinstance(v, str) and v in {
                "executive", "sponsor", "committee", "host"
            },
            "مرجع پاسخ‌گویی نامعتبر است"
        )

        require(
            "notes",
            lambda v: isinstance(v, str)
            and bool(v.strip())
            and len(v.strip()) <= 4000,
            "دلیل انتخاب جایگاه سازمانی الزامی است"
        )

        if payload.get("location") == "other":
            require(
                "customLocation",
                lambda v: is_text(v) and len(v.strip()) <= 255,
                "عنوان جایگاه سازمانی را مشخص کنید"
            )

    elif step_number == 5:
        for field in ("vision", "mission"):
            require(
                field,
                lambda v: is_text(v) and len(v.strip()) <= 4000,
                "متن معتبر و غیرخالی الزامی است"
            )

        require(
            "meeting_frequency",
            lambda v: isinstance(v, str) and v in {
                "ماهانه", "فصلی", "شش‌ماهه"
            },
            "دوره جلسات نامعتبر است"
        )

        require(
            "accepted",
            lambda v: v is True,
            "تأیید منشور الزامی است"
        )

    elif step_number == 6:
        require(
            "committeeName", is_text,
            "نام کمیته الزامی است"
        )

        for field in ("chairPersonId", "secretaryPersonId"):
            require(
                field,
                lambda v: type(v) is int and v > 0,
                "شناسه شخص سازمانی معتبر نیست"
            )

        require(
            "members",
            lambda v: isinstance(v, list),
            "ساختار اعضای کمیته معتبر نیست"
        )

        require(
            "accepted",
            lambda v: v is True,
            "تایید ساختار کمیته الزامی است"
        )

    elif step_number == 7:
        from .manager_engine import validate_appointment_input

        validate_appointment_input(payload)

    elif step_number == 8:
        require(
            "departments",
            lambda v: (
                is_nonempty_list(v)
                and all(
                    isinstance(d, dict)
                    and is_id(d.get("id"))
                    and is_text(d.get("name"))
                    and is_text(d.get("code"))
                    for d in v
                )
            ),
            "حداقل یک واحد سازمانی معتبر الزامی است"
        )

    elif step_number == 9:
        require("businessType", is_text, "نوع سازمان الزامی است")

        require(
            "matrix",
            lambda v: (
                isinstance(v, dict)
                and len(v) >= 10
                and all(isinstance(row, dict) for row in v.values())
            ),
            "ماتریس RACI ناقص یا نامعتبر است"
        )

        require(
            "roleAssignments",
            lambda v: isinstance(v, dict),
            "ساختار تخصیص نقش‌ها نامعتبر است"
        )

    elif step_number == 10:
        require(
            "processes",
            lambda v: (
                is_nonempty_list(v)
                and all(
                    isinstance(p, dict) and is_text(p.get("name"))
                    for p in v
                )
            ),
            "حداقل یک فرآیند معتبر الزامی است"
        )

        for field in ("workflows", "kpis"):
            require(
                field,
                lambda v: isinstance(v, list)
                and all(isinstance(item, dict) for item in v),
                "ساختار اطلاعات نامعتبر است"
            )

        require("modelId", is_id, "شناسه مدل عملیاتی نامعتبر است")

    elif step_number == 11:
        require("tenantName", is_text, "نام Tenant الزامی است")

        require(
            "modules",
            lambda v: isinstance(v, list) and all(is_text(i) for i in v),
            "ساختار ماژول‌ها نامعتبر است"
        )

        require("configId", is_id, "شناسه پیکربندی نامعتبر است")

    elif step_number == 12:
        require("scope", is_text, "محدوده پایلوت الزامی است")
        require("departments", is_text_list, "واحدهای پایلوت الزامی است")
        require("startDate", is_text, "تاریخ شروع الزامی است")

        require(
            "targetAssets", is_positive_integer,
            "تعداد هدف دارایی‌ها باید مثبت باشد"
        )

        require(
            "duration", is_positive_integer,
            "مدت پایلوت باید مثبت باشد"
        )

        require("pilotId", is_id, "شناسه پایلوت نامعتبر است")

    if errors:
        raise StepValidationError(errors)

    return {
        key: value
        for key, value in payload.items()
        if key not in {"completed", "isFinal"}
    }
