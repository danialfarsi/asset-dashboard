from django.db import models
from django.conf import settings


class EstablishmentRequest(models.Model):
    STATUS_CHOICES = [
        ('draft', 'پیش‌نویس'),
        ('submitted', 'ارسال شده'),
        ('approved', 'تأیید شده'),
        ('rejected', 'رد شده'),
        ('active', 'فعال')
    ]
    
    title = models.CharField(max_length=255)
    description = models.TextField()
    justification = models.TextField()
    business_case = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, 
        on_delete=models.CASCADE, 
        related_name='establishment_requests'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    current_step = models.IntegerField(default=1)
    
    # ===== فیلد organization =====
    organization = models.ForeignKey(
        'accounts.Organization',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='viam_establishment_requests',
        verbose_name='سازمان'
    )
    
    def get_step_display(self):
        steps = {
            1: 'ثبت درخواست تأسیس',
            2: 'تعیین حامی اجرایی',
            3: 'انتخاب مدل حکمرانی',
            4: 'تعیین محل استقرار سازمانی',
            5: 'تدوین منشور',
            6: 'تشکیل کمیته',
            7: 'تعیین مدیر IAM',
            8: 'تعیین نمایندگان واحدها',
            9: 'تعریف RACI اولیه',
            10: 'تصویب مدل عملیاتی',
            11: 'پیکربندی در پلتفرم',
            12: 'آغاز پایلوت'
        }
        return steps.get(self.current_step, f'گام {self.current_step}')
    
    def get_status_display(self):
        status_map = {
            'draft': 'پیش‌نویس',
            'submitted': 'ارسال شده',
            'approved': 'تأیید شده',
            'rejected': 'رد شده',
            'active': 'فعال'
        }
        return status_map.get(self.status, self.status)


class IAMCharter(models.Model):
    STATUS_CHOICES = [
        ('draft', 'پیش‌نویس'),
        ('approved', 'تأیید شده'),
        ('active', 'فعال')
    ]
    title = models.CharField(max_length=255, default='منشور IAM')
    version = models.CharField(max_length=20, default='1.0')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    vision = models.TextField(blank=True)
    mission = models.TextField(blank=True)
    values = models.JSONField(default=list)
    objectives = models.JSONField(default=list)
    scope = models.TextField(blank=True)
    governance_structure = models.JSONField(default=dict)
    meeting_frequency = models.CharField(max_length=50, default='ماهانه')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='charters')
    created_at = models.DateTimeField(auto_now_add=True)


class IAMRepresentative(models.Model):
    ROLE_CHOICES = [
        ('unit_manager', 'مدیر واحد'),
        ('deputy', 'معاون'),
        ('expert', 'کارشناس')
    ]
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='iam_reps')
    department = models.CharField(max_length=255)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='unit_manager')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)


class RACIMatrix(models.Model):
    RESPONSIBILITY_CHOICES = [
        ('R', 'مسئول'),
        ('A', 'پاسخگو'),
        ('C', 'مشورت'),
        ('I', 'مطلع')
    ]
    ACTIVITY_CHOICES = [
        ('discovery', 'کشف'),
        ('valuation', 'ارزش‌گذاری'),
        ('protection', 'حفاظت'),
        ('development', 'توسعه')
    ]
    ROLE_CHOICES = [
        ('org_admin', 'مدیر شرکت'),
        ('unit_manager', 'مدیر واحد'),
        ('legal', 'حقوقی'),
        ('it', 'فناوری')
    ]
    activity = models.CharField(max_length=20, choices=ACTIVITY_CHOICES)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    responsibility = models.CharField(max_length=1, choices=RESPONSIBILITY_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        unique_together = ['activity', 'role']


class OperationalModel(models.Model):
    STATUS_CHOICES = [
        ('draft', 'پیش‌نویس'),
        ('approved', 'تأیید شده'),
        ('active', 'فعال')
    ]
    name = models.CharField(max_length=255)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    processes = models.JSONField(default=list)
    workflows = models.JSONField(default=list)
    kpis = models.JSONField(default=list)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='op_models')
    created_at = models.DateTimeField(auto_now_add=True)


class VIAMPilot(models.Model):
    STATUS_CHOICES = [
        ('planned', 'برنامه‌ریزی'),
        ('in_progress', 'در حال اجرا'),
        ('completed', 'تکمیل شده')
    ]
    name = models.CharField(max_length=255)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='planned')
    scope = models.TextField()
    departments = models.JSONField(default=list)
    asset_count_target = models.IntegerField(default=30)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    assets_discovered = models.IntegerField(default=0)
    assets_registered = models.IntegerField(default=0)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='pilots')
    created_at = models.DateTimeField(auto_now_add=True)


class VIAMStepHistory(models.Model):
    governance = models.ForeignKey(EstablishmentRequest, on_delete=models.CASCADE, related_name='step_history')
    step_number = models.IntegerField()
    step_title = models.CharField(max_length=200)
    action_taken = models.TextField()
    completed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    completed_at = models.DateTimeField(auto_now_add=True)
    notes = models.TextField(blank=True)
    
    class Meta:
        ordering = ['governance', 'step_number']


# ═══════════════════════════════════════════════════════════
# 🎯 Tenant Configuration (گام ۱۱ VIAM-01)
# ═══════════════════════════════════════════════════════════

class TenantConfig(models.Model):
    """پیکربندی واحد IAM در پلتفرم متا (گام ۱۱)"""
    
    organization = models.OneToOneField(
        'accounts.Organization',
        on_delete=models.CASCADE,
        related_name='tenant_config',
        verbose_name="سازمان"
    )
    
    tenant_name = models.CharField(
        max_length=255,
        verbose_name="نام Tenant",
        help_text="مثال: شرکت فولاد - IAM"
    )
    
    # ماژول‌های فعال: ['VIAM-01', 'VIAM-02', ...]
    enabled_modules = models.JSONField(
        default=list,
        verbose_name="ماژول‌های فعال",
        help_text="لیست کدهای VIAM که فعال هستند"
    )
    
    notes = models.TextField(
        blank=True,
        verbose_name="یادداشت‌های پیکربندی"
    )
    
    is_active = models.BooleanField(
        default=True,
        verbose_name="پنل IAM فعال"
    )
    
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='tenant_configs',
        verbose_name="ایجادکننده"
    )
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        verbose_name = "پیکربندی Tenant"
        verbose_name_plural = "پیکربندی‌های Tenant"
    
    def __str__(self):
        return f"Tenant - {self.tenant_name}"


class EstablishmentStepData(models.Model):
    """Persistent data for VIAM establishment steps."""

    governance = models.ForeignKey(
        EstablishmentRequest,
        on_delete=models.CASCADE,
        related_name="step_records",
    )

    step_number = models.PositiveSmallIntegerField()

    payload = models.JSONField(
        default=dict,
        blank=True,
    )

    is_completed = models.BooleanField(default=False)

    completed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="viam_completed_steps",
    )

    completed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["step_number"]

        constraints = [
            models.UniqueConstraint(
                fields=["governance", "step_number"],
                name="viam_unique_establishment_step",
            ),
            models.CheckConstraint(
                check=models.Q(
                    step_number__gte=1,
                    step_number__lte=12,
                ),
                name="viam_valid_step_number",
            ),
        ]

        verbose_name = "اطلاعات مرحله استقرار"
        verbose_name_plural = "اطلاعات مراحل استقرار"

    def __str__(self):
        return f"{self.governance_id} - Step {self.step_number}"


class OrganizationalPerson(models.Model):
    """Organizational identity independent of platform authentication."""

    AFFILIATION_CHOICES = [
        ("internal", "درون‌سازمانی"),
        ("external", "برون‌سازمانی"),
    ]

    organization = models.ForeignKey(
        "accounts.Organization",
        on_delete=models.CASCADE,
        related_name="viam_persons",
    )

    full_name = models.CharField(max_length=255)

    position = models.CharField(max_length=255)

    affiliation_type = models.CharField(
        max_length=20,
        choices=AFFILIATION_CHOICES,
        default="internal",
    )

    user_account = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="viam_person_identity",
    )

    department = models.ForeignKey(
        "accounts.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="viam_persons",
    )

    is_active = models.BooleanField(default=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="viam_persons_created",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["full_name", "id"]

        verbose_name = "شخص سازمانی VIAM"
        verbose_name_plural = "اشخاص سازمانی VIAM"

        indexes = [
            models.Index(
                fields=["organization", "is_active"],
                name="viam_person_org_active_idx",
            ),
        ]

        constraints = [
            models.CheckConstraint(
                check=models.Q(
                    affiliation_type__in=["internal", "external"]
                ),
                name="viam_person_valid_affiliation",
            ),
        ]

    def clean(self):
        from django.core.exceptions import ValidationError

        super().clean()

        errors = {}

        if not self.full_name or not self.full_name.strip():
            errors["full_name"] = "نام شخص الزامی است"

        if not self.position or not self.position.strip():
            errors["position"] = "سمت سازمانی الزامی است"

        if self.department_id:
            if self.department.organization_id != self.organization_id:
                errors["department"] = "واحد متعلق به سازمان نیست"

        if self.user_account_id:
            if self.user_account.organization_id != self.organization_id:
                errors["user_account"] = "کاربر متعلق به سازمان نیست"
            elif self.user_account.role == "super_admin":
                errors["user_account"] = "ادمین پلتفرم قابل اتصال نیست"

        if errors:
            raise ValidationError(errors)

    def __str__(self):
        return f"{self.full_name} - {self.position}"



class DepartmentManagerAssignment(models.Model):
    """Organizational appointment independent of user registration."""

    STATUS_CHOICES = [
        ("pending", "در انتظار تصویب"),
        ("active", "فعال"),
        ("ended", "خاتمه‌یافته"),
    ]

    governance = models.ForeignKey(
        EstablishmentRequest,
        on_delete=models.PROTECT,
        related_name="department_assignments",
    )

    department = models.ForeignKey(
        "accounts.Department",
        on_delete=models.PROTECT,
        related_name="viam_manager_assignments",
    )

    person = models.ForeignKey(
        OrganizationalPerson,
        on_delete=models.PROTECT,
        related_name="department_assignments",
    )

    appointed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="viam_department_appointments",
    )

    appointed_at = models.DateTimeField(
        auto_now_add=True,
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="pending",
    )

    ended_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    end_reason = models.TextField(
        blank=True,
        default="",
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        ordering = ["-appointed_at", "-id"]

        verbose_name = "انتصاب مدیر واحد VIAM"
        verbose_name_plural = "انتصابات مدیران واحدهای VIAM"

        constraints = [
            models.UniqueConstraint(
                fields=["department"],
                condition=models.Q(
                    status__in=["pending", "active"]
                ),
                name="viam_unique_current_dept_manager",
            ),
            models.CheckConstraint(
                check=models.Q(
                    status__in=["pending", "active", "ended"]
                ),
                name="viam_dept_assignment_valid_status",
            ),
            models.CheckConstraint(
                check=(
                    models.Q(
                        status="ended",
                        ended_at__isnull=False,
                    )
                    |
                    models.Q(
                        status__in=["pending", "active"],
                        ended_at__isnull=True,
                    )
                ),
                name="viam_dept_assignment_end_state",
            ),
        ]

        indexes = [
            models.Index(
                fields=["governance", "status"],
                name="viam_dept_assign_gov_idx",
            ),
        ]

    def clean(self):
        from django.core.exceptions import ValidationError

        super().clean()

        errors = {}

        if self.governance_id:
            org_id = self.governance.organization_id

            if not org_id:
                errors["governance"] = (
                    "سازمان پرونده استقرار مشخص نیست"
                )

            if self.department_id:
                if self.department.organization_id != org_id:
                    errors["department"] = (
                        "واحد متعلق به سازمان پرونده نیست"
                    )

                elif (
                    self.status != "ended"
                    and self.department.status == "inactive"
                ):
                    errors["department"] = (
                        "واحد غیرفعال قابل انتصاب نیست"
                    )

            if self.person_id:
                person = self.person

                if person.organization_id != org_id:
                    errors["person"] = (
                        "شخص متعلق به سازمان پرونده نیست"
                    )

                elif self.status != "ended":
                    if not person.is_active:
                        errors["person"] = (
                            "شخص غیرفعال قابل انتصاب نیست"
                        )

                    elif person.affiliation_type != "internal":
                        errors["person"] = (
                            "مدیر واحد باید درون‌سازمانی باشد"
                        )

                    elif (
                        person.department_id
                        and person.department_id != self.department_id
                    ):
                        errors["person"] = (
                            "شخص به واحد دیگری منتسب شده است"
                        )

                    elif person.user_account_id:
                        account = person.user_account

                        if (
                            account.organization_id != org_id
                            or not account.is_active
                            or account.role != "org_user"
                            or account.department_id != self.department_id
                        ):
                            errors["person"] = (
                                "حساب موجود با مسئولیت واحد سازگار نیست"
                            )

            if self._state.adding and self.appointed_by_id:
                actor = self.appointed_by

                if (
                    actor.role != "org_admin"
                    or actor.organization_id != org_id
                    or not actor.is_active
                ):
                    errors["appointed_by"] = (
                        "صادرکننده انتصاب مجاز نیست"
                    )

        if self.status == "ended":
            if not self.ended_at:
                errors["ended_at"] = (
                    "زمان خاتمه مسئولیت الزامی است"
                )

            if not self.end_reason.strip():
                errors["end_reason"] = (
                    "دلیل خاتمه مسئولیت الزامی است"
                )

        elif self.ended_at:
            errors["ended_at"] = (
                "انتصاب جاری نباید تاریخ خاتمه داشته باشد"
            )

        if errors:
            raise ValidationError(errors)

    def __str__(self):
        return f"{self.department} - {self.person}"



class DepartmentManagerInvitation(models.Model):
    """Single-use invitation bound to a VIAM appointment."""

    STATUS_CHOICES = [
        ("pending", "در انتظار پذیرش"),
        ("accepted", "پذیرفته‌شده"),
        ("revoked", "لغوشده"),
        ("expired", "منقضی‌شده"),
    ]

    assignment = models.ForeignKey(
        DepartmentManagerAssignment,
        on_delete=models.PROTECT,
        related_name="invitations",
    )

    token_hash = models.CharField(
        max_length=64,
        unique=True,
        editable=False,
    )

    invited_email = models.EmailField(
        max_length=254,
        blank=True,
        default="",
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="pending",
    )

    issued_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="viam_invitations_issued",
    )

    issued_at = models.DateTimeField(
        auto_now_add=True,
    )

    expires_at = models.DateTimeField()

    accepted_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    accepted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="viam_invitations_accepted",
    )

    revoked_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    revoked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="viam_invitations_revoked",
    )

    class Meta:
        ordering = ["-issued_at", "-id"]

        constraints = [
            models.UniqueConstraint(
                fields=["assignment"],
                condition=models.Q(status="pending"),
                name="viam_unique_pending_invite",
            ),
            models.CheckConstraint(
                check=models.Q(
                    status__in=[
                        "pending",
                        "accepted",
                        "revoked",
                        "expired",
                    ]
                ),
                name="viam_invite_valid_status",
            ),
            models.CheckConstraint(
                check=models.Q(
                    expires_at__gt=models.F("issued_at")
                ),
                name="viam_invite_valid_expiry",
            ),
            models.CheckConstraint(
                check=(
                    models.Q(
                        status="accepted",
                        accepted_at__isnull=False,
                        accepted_by__isnull=False,
                    )
                    |
                    (
                        ~models.Q(status="accepted")
                        & models.Q(
                            accepted_at__isnull=True,
                            accepted_by__isnull=True,
                        )
                    )
                ),
                name="viam_invite_accept_state",
            ),
            models.CheckConstraint(
                check=(
                    models.Q(
                        status="revoked",
                        revoked_at__isnull=False,
                    )
                    |
                    (
                        ~models.Q(status="revoked")
                        & models.Q(revoked_at__isnull=True)
                    )
                ),
                name="viam_invite_revoke_state",
            ),
        ]

        indexes = [
            models.Index(
                fields=["status", "expires_at"],
                name="viam_invite_expiry_idx",
            ),
        ]

    @property
    def is_usable(self):
        from django.utils import timezone

        return (
            self.status == "pending"
            and self.expires_at > timezone.now()
            and self.assignment.status in [
                "pending",
                "active",
            ]
        )

    def __str__(self):
        return f"VIAM invitation #{self.pk}"
