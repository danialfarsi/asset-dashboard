"""VIAM Adaptive Charter Engine — deterministic rule-based generator."""

from .establishment_validators import StepValidationError

ENGINE_VERSION = "1.0.0"

GOALS = {
    "registry": "ایجاد رجیستری جامع دارایی‌های نامشهود",
    "valuation": "استقرار نظام ارزش‌گذاری دارایی‌های نامشهود",
    "protection": "حفاظت از دارایی‌ها و حقوق مالکیت فکری",
    "development": "توسعه و بهره‌برداری از دارایی‌های نامشهود",
    "enterprise_value": "ارتقای ارزش و مزیت رقابتی سازمان",
}

DRIVERS = {
    "discovery": "شناسایی دارایی‌های نامشهود",
    "valuation": "تعیین ارزش دارایی‌ها",
    "knowledge": "حفظ و توسعه دانش سازمانی",
    "protection": "کاهش ریسک از دست رفتن دارایی‌ها",
    "commercialization": "بهره‌برداری اقتصادی از دارایی‌ها",
    "strategy": "همسویی دارایی‌ها با راهبرد سازمان",
}

MATURITY = {
    "none": "ایجاد زیرساخت اولیه و فرهنگ مدیریت دارایی‌های نامشهود",
    "informal": "رسمی‌سازی فعالیت‌های پراکنده و مستندسازی فرآیندها",
    "partial": "یکپارچه‌سازی فرآیندهای موجود و رفع شکاف‌های اجرایی",
    "formal": "بهبود مستمر، پایش عملکرد و ارتقای نظام موجود",
}

SCOPES = {
    "enterprise": "تمام حوزه‌های سازمان در چارچوب اختیارات مصوب",
    "departments": "حوزه‌های منتخب که در مراحل بعد تعیین می‌شوند",
    "pilot": "دامنه محدود پایلوت که در مرحله دوازدهم تعیین می‌شود",
}

GOVERNANCE = {
    "centralized": (
        "متمرکز",
        "سیاست‌گذاری، هماهنگی و کنترل فرآیندها در هسته "
        "مرکزی VIAM انجام می‌شود."
    ),
    "network": (
        "شبکه‌ای",
        "اجرای فعالیت‌ها به‌صورت مشارکتی و با هماهنگی "
        "هسته مرکزی VIAM انجام می‌شود."
    ),
    "federal": (
        "فدرال",
        "سیاست‌های مشترک در سطح مرکزی تعیین می‌شوند و "
        "اختیارات اجرایی مطابق چارچوب مصوب تفویض می‌شوند."
    ),
    "hybrid": (
        "ترکیبی",
        "سیاست‌گذاری و نظارت مرکزی با اجرای توزیع‌شده "
        "و تفویض اختیارات مصوب ترکیب می‌شود."
    ),
}

DEPLOYMENT = {
    "pilot_first": "استقرار از طریق پایلوت محدود و توسعه تدریجی",
    "phased": "استقرار مرحله‌ای و توسعه کنترل‌شده دامنه فعالیت",
    "integration": "یکپارچه‌سازی و ارتقای نظام موجود",
}

LOCATIONS = {
    "ceo": "مدیریت عالی سازمان",
    "strategy": "راهبرد و توسعه سازمانی",
    "tech": "فناوری، نوآوری و کیفیت",
    "research": "پژوهش و مدیریت دانش",
    "committee": "کمیته راهبری",
}

INDEPENDENCE = {
    "independent": (
        "اجرای مستقل فرآیندهای مصوب در حدود اختیارات تفویض‌شده"
    ),
    "semi": (
        "استقلال در فعالیت‌های جاری و اخذ تأیید "
        "برای تصمیمات کلیدی"
    ),
    "dependent": (
        "اجرای فعالیت‌ها تحت نظارت و تأیید مرجع بالادستی"
    ),
}

REPORTING = {
    "executive": "مدیریت عالی سازمان",
    "sponsor": "حامی اجرایی",
    "committee": "کمیته راهبری",
    "host": "مرجع راهبری منتخب",
}

CYCLES = {
    "monthly": "ماهانه",
    "quarterly": "فصلی",
    "semiannual": "شش‌ماهه",
}

AUTHORITY = {
    "executive": "اختیار در سطح مدیریت عالی",
    "deputy": "اختیار در سطح معاونت",
    "delegated": "اختیار تفویض‌شده",
}

RESPONSIBILITIES = {
    "strategy": "راهبری راهبردی",
    "resources": "پیگیری تأمین منابع",
    "coordination": "هماهنگی فرابخشی",
    "oversight": "نظارت بر عملکرد",
    "committee": "حمایت از تشکیل و فعالیت کمیته",
}

COMMITMENT = {
    "approved": "تعهد تأمین منابع ثبت شده است.",
    "conditional": "تأمین منابع مشروط به تحقق شرایط اعلام‌شده است.",
    "pending": "تعهد قطعی تأمین منابع هنوز ثبت نشده است.",
}

VALUES = [
    "شفافیت",
    "پاسخ‌گویی",
    "محرمانگی",
    "خلق ارزش",
    "همکاری فرابخشی",
    "بهبود مستمر",
]


def build_charter(organization_name, records):

    if set(records) != {1, 2, 3, 4}:
        raise StepValidationError({
            "charter": "تکمیل مستند چهار مرحله قبلی الزامی است"
        })

    first = records[1]
    sponsor = records[2]
    governance = records[3]
    placement = records[4]

    case = first.get("business_case") or {}

    try:
        objectives = [
            GOALS[item] for item in case["goals"]
        ]

        drivers = [
            DRIVERS[item] for item in case["drivers"]
        ]

        maturity = MATURITY[case["maturity"]]
        scope = SCOPES[case["scope"]]

        model_label, model_description = GOVERNANCE[
            governance["model"]
        ]

        deployment = DEPLOYMENT[
            governance["deploymentStrategy"]
        ]

        location = (
            placement["customLocation"]
            if placement["location"] == "other"
            else LOCATIONS[placement["location"]]
        )

        independence = INDEPENDENCE[
            placement["independence"]
        ]

        reporting = REPORTING[
            placement["reportingAuthority"]
        ]

        cycle = CYCLES[sponsor["reportingCycle"]]

        authority = AUTHORITY[sponsor["authorityLevel"]]

        responsibilities = [
            RESPONSIBILITIES[item]
            for item in sponsor["responsibilities"]
        ]

        commitment = COMMITMENT[
            sponsor["resourceCommitment"]
        ]

        sponsor_name = sponsor["sponsorName"]
        sponsor_position = sponsor["position"]

        if not objectives or not drivers or not responsibilities:
            raise ValueError("Incomplete context")

    except (KeyError, TypeError, ValueError):
        raise StepValidationError({
            "charter": (
                "اطلاعات مراحل قبلی ناقص یا متعلق به نسخه قدیمی است؛ "
                "بازبینی اطلاعات الزامی است."
            )
        })

    values = list(VALUES)

    if "knowledge" in case["drivers"]:
        values.append("اشتراک و حفظ دانش")

    if "commercialization" in case["drivers"]:
        values.append("بهره‌برداری مسئولانه")

    vision = (
        f"تبدیل مدیریت دارایی‌های نامشهود به یک قابلیت "
        f"راهبردی در {organization_name} با هدف "
        f"{'، '.join(objectives)}."
    )

    mission = (
        f"ایجاد نظام مدیریت دارایی‌های نامشهود در "
        f"{organization_name} از طریق "
        f"{'، '.join(drivers)}، "
        f"در چارچوب حکمرانی {model_label}."
    )

    articles = [
        {
            "number": 1,
            "title": "هویت و فلسفه تأسیس",
            "content": (
                f"واحد مجازی مدیریت دارایی‌های نامشهود "
                f"در {organization_name} با هدف "
                f"{'، '.join(drivers)} طراحی می‌شود."
            ),
        },
        {
            "number": 2,
            "title": "چشم‌انداز",
            "content": vision,
        },
        {
            "number": 3,
            "title": "مأموریت",
            "content": mission,
        },
        {
            "number": 4,
            "title": "ارزش‌ها و اصول بنیادین",
            "content": "، ".join(values),
        },
        {
            "number": 5,
            "title": "اهداف راهبردی",
            "content": "؛ ".join(objectives + [maturity]),
        },
        {
            "number": 6,
            "title": "دامنه فعالیت",
            "content": f"{scope}. راهبرد استقرار: {deployment}.",
        },
        {
            "number": 7,
            "title": "مدل حکمرانی",
            "content": (
                f"مدل حکمرانی منتخب: {model_label}. "
                f"{model_description}"
            ),
        },
        {
            "number": 8,
            "title": "جایگاه و استقلال سازمانی",
            "content": (
                f"مرجع راهبری پیشنهادی: {location}. "
                f"حدود استقلال عملکردی: {independence}. "
                "جایگاه فعلاً مفهومی است و در مرحله هشتم "
                "با ساختار واقعی سازمان تطبیق داده می‌شود."
            ),
        },
        {
            "number": 9,
            "title": "حدود اختیارات",
            "content": (
                f"واحد در چارچوب {independence} فعالیت می‌کند. "
                "تصمیمات مالی، حقوقی و انتقال مالکیت دارایی‌ها "
                "نیازمند مجوز مراجع ذی‌صلاح سازمان است. "
                "این منشور به‌تنهایی مجوز دسترسی سیستمی ایجاد نمی‌کند."
            ),
        },
        {
            "number": 10,
            "title": "نقش‌ها و مسئولیت‌ها",
            "content": (
                f"حامی اجرایی: {sponsor_name}، "
                f"با سمت اعلام‌شده {sponsor_position}. "
                f"سطح اختیار اعلام‌شده: {authority}. "
                f"مسئولیت‌ها: {'، '.join(responsibilities)}. "
                "کمیته راهبری، مدیر IAM و نمایندگان سازمانی "
                "در مراحل بعد تعیین می‌شوند."
            ),
        },
        {
            "number": 11,
            "title": "مدیریت چرخه عمر دارایی‌ها",
            "content": (
                "شناسایی، ثبت، طبقه‌بندی، ارزیابی، حفاظت، "
                "توسعه، بهره‌برداری و بازنگری دارایی‌ها "
                "براساس فرآیندهای مصوب سازمان انجام می‌شود."
            ),
        },
        {
            "number": 12,
            "title": "محرمانگی و حفاظت",
            "content": (
                "اطلاعات دارایی‌ها براساس سطح محرمانگی، "
                "اصل حداقل دسترسی و الزامات حقوقی سازمان "
                "نگهداری و پردازش می‌شوند."
            ),
        },
        {
            "number": 13,
            "title": "مدیریت تعارض منافع",
            "content": (
                "تعارض منافع باید اعلام و مستند شود. "
                "تصمیمات حساس مطابق سازوکار مصوب "
                "به مرجع ذی‌صلاح ارجاع می‌شوند."
            ),
        },
        {
            "number": 14,
            "title": "تأمین منابع",
            "content": (
                f"{commitment} "
                "تخصیص منابع در حدود بودجه و "
                "اختیارات مصوب سازمان انجام خواهد شد."
            ),
        },
        {
            "number": 15,
            "title": "نظارت و گزارش‌دهی",
            "content": (
                f"مرجع پاسخ‌گویی: {reporting}. "
                f"دوره گزارش‌دهی: {cycle}. "
                "شاخص‌های عملکرد در مراحل بعد تعریف می‌شوند."
            ),
        },
        {
            "number": 16,
            "title": "بازنگری و اصلاح منشور",
            "content": (
                "منشور باید متناسب با تغییر شرایط سازمان "
                "بازنگری شود. اصلاح تصمیمات بنیادین مستلزم "
                "بازبینی مراحل مرتبط و تأیید مرجع ذی‌صلاح است."
            ),
        },
    ]

    return {
        "title": f"منشور واحد مجازی مدیریت دارایی‌های نامشهود {organization_name}",
        "version": "1.0",
        "engine_version": ENGINE_VERSION,
        "generation_method": "rule_based",
        "document_status": "draft",
        "vision": vision,
        "mission": mission,
        "values": values,
        "objectives": objectives + [maturity],
        "scope": scope,
        "meeting_frequency": "ماهانه",
        "articles": articles,
    }


def generate_for_request(governance):
    records = {
        record.step_number: record.payload
        for record in governance.step_records.filter(
            step_number__in=[1, 2, 3, 4],
            is_completed=True,
        )
    }

    return build_charter(
        governance.organization.name,
        records,
    )


def finalize_charter(governance, payload):
    charter = generate_for_request(governance)

    for field in ("vision", "mission"):
        charter[field] = payload[field].strip()

    charter["meeting_frequency"] = payload["meeting_frequency"]

    charter["articles"][1]["content"] = charter["vision"]
    charter["articles"][2]["content"] = charter["mission"]

    charter["document_status"] = "confirmed_for_establishment"

    return charter
