"""Transactional acceptance of VIAM manager invitations."""

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone

from accounts.models import Department

from ...viam_models import (
    DepartmentManagerAssignment,
    DepartmentManagerInvitation,
    OrganizationalPerson,
)

from .department_invitation import DepartmentInvitationService
from .establishment_validators import StepValidationError
from .establishment_workflow import WorkflowError


User = get_user_model()


class InvitationAcceptanceService:

    @classmethod
    def invalid_invitation(cls):
        raise WorkflowError(
            "دعوت نامعتبر، مصرف‌شده یا منقضی شده است",
            "not_found",
        )

    @classmethod
    def get_info(cls, token):

        invitation = DepartmentInvitationService.find_usable(
            token
        )

        if invitation is None:
            cls.invalid_invitation()

        assignment = invitation.assignment
        department = assignment.department
        organization = assignment.governance.organization
        person = assignment.person

        if (
            department.organization_id != organization.pk
            or person.organization_id != organization.pk
        ):
            cls.invalid_invitation()

        return {
            "invitation_type": "viam",
            "department_id": department.pk,
            "department_name": department.name,
            "organization_id": organization.pk,
            "organization_name": organization.name,
            "organization_code": organization.code,
            "person_name": person.full_name,
            "person_position": person.position,
            "expires_at": invitation.expires_at,
        }

    @classmethod
    @transaction.atomic
    def accept(cls, token, data):

        if not isinstance(data, dict):
            raise StepValidationError({
                "payload": "ساختار درخواست معتبر نیست"
            })

        candidate = DepartmentInvitationService.find_usable(
            token
        )

        if candidate is None:
            cls.invalid_invitation()

        # Use the same assignment-first locking order
        # as the invitation issuance service.

        assignment = (
            DepartmentManagerAssignment.objects
            .select_for_update()
            .get(pk=candidate.assignment_id)
        )

        person = (
            OrganizationalPerson.objects
            .select_for_update()
            .get(pk=assignment.person_id)
        )

        invitation = (
            DepartmentManagerInvitation.objects
            .select_for_update()
            .get(pk=candidate.pk)
        )

        department = (
            Department.objects
            .select_for_update()
            .get(pk=assignment.department_id)
        )

        governance = assignment.governance
        organization = governance.organization

        if (
            not invitation.is_usable
            or invitation.token_hash
            != DepartmentInvitationService.hash_token(token)
            or governance.status not in [
                "draft",
                "submitted",
                "approved",
                "active",
            ]
            or organization.status != "active"
            or department.status == "inactive"
            or department.organization_id != organization.pk
            or person.organization_id != organization.pk
            or not person.is_active
            or person.affiliation_type != "internal"
            or person.user_account_id
        ):
            cls.invalid_invitation()

        try:
            assignment.full_clean()
        except ValidationError as error:
            raise StepValidationError(error.message_dict)

        if User.objects.filter(
            department=department,
            role="org_user",
            is_active=True,
        ).exists():
            raise StepValidationError({
                "department": "این واحد دارای حساب مدیر فعال است"
            })

        email = DepartmentInvitationService.normalize_email(
            data.get("email")
        )

        username = data.get("username")
        password = data.get("password")

        if not isinstance(username, str) or not username.strip():
            raise StepValidationError({
                "username": "نام کاربری الزامی است"
            })

        username = username.strip()

        if not isinstance(password, str) or not 8 <= len(password) <= 128:
            raise StepValidationError({
                "password": "رمز عبور باید بین ۸ تا ۱۲۸ کاراکتر باشد"
            })

        if User.objects.filter(email__iexact=email).exists():
            raise StepValidationError({
                "email": "این ایمیل قبلاً ثبت شده است"
            })

        if User.objects.filter(username__iexact=username).exists():
            raise StepValidationError({
                "username": "این نام کاربری قبلاً ثبت شده است"
            })

        # The registered organizational identity is authoritative.

        name_parts = person.full_name.strip().split(maxsplit=1)

        org_admin = User.objects.filter(
            organization=organization,
            role="org_admin",
            is_active=True,
        ).order_by("id").first()

        user = User(
            email=email,
            username=username,
            first_name=name_parts[0],
            last_name=name_parts[1] if len(name_parts) > 1 else "",
            role="org_user",
            organization=organization,
            department=department,
            organization_type=(
                org_admin.organization_type
                if org_admin else None
            ),
            is_active=True,
        )

        try:
            validate_password(password, user=user)
            user.set_password(password)
            user.full_clean()
        except ValidationError as error:
            raise StepValidationError({
                "registration": error.messages
            })

        try:
            with transaction.atomic():

                user.save()

                person.user_account = user
                person.department = department
                person.full_clean()
                person.save(update_fields=[
                    "user_account",
                    "department",
                    "updated_at",
                ])

                invitation.status = "accepted"
                invitation.accepted_at = timezone.now()
                invitation.accepted_by = user
                invitation.save(update_fields=[
                    "status",
                    "accepted_at",
                    "accepted_by",
                ])

                # Disable any remaining legacy department token.

                department.invite_token = None
                department.invite_used = True
                department.save(update_fields=[
                    "invite_token",
                    "invite_used",
                ])

        except ValidationError as error:
            raise StepValidationError({
                "registration": error.messages
            })

        except IntegrityError:
            raise StepValidationError({
                "registration": "ثبت حساب با اطلاعات تکراری امکان‌پذیر نیست"
            })

        return user
