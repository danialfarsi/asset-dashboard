"""Secure VIAM department manager invitation lifecycle."""

import hashlib
import secrets
from datetime import timedelta

from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.utils import timezone
from django.contrib.auth import get_user_model

from ...viam_models import (
    DepartmentManagerAssignment,
    DepartmentManagerInvitation,
    OrganizationalPerson,
)

from .establishment_workflow import WorkflowError
from .establishment_validators import StepValidationError


INVITATION_VALIDITY_DAYS = 7


class DepartmentInvitationService:

    @staticmethod
    def hash_token(token):
        return hashlib.sha256(
            token.encode("utf-8")
        ).hexdigest()

    @staticmethod
    def normalize_email(email):
        if not isinstance(email, str):
            raise StepValidationError({
                "email": "ایمیل معتبر الزامی است"
            })

        email = email.strip().lower()

        try:
            if len(email) > 254:
                raise ValidationError("Invalid email")

            validate_email(email)

        except ValidationError:
            raise StepValidationError({
                "email": "نشانی ایمیل معتبر نیست"
            })

        return email

    @classmethod
    def get_locked_assignment(cls, assignment_id, actor):

        if (
            not actor.is_authenticated
            or not actor.is_active
            or actor.role != "org_admin"
            or not actor.organization_id
        ):
            raise WorkflowError(
                "دسترسی مجاز نیست",
                "permission_denied",
            )

        if (
            type(assignment_id) is not int
            or not 0 < assignment_id <= 9223372036854775807
        ):
            raise StepValidationError({
                "assignmentId": "شناسه انتصاب نامعتبر است"
            })

        assignment = (
            DepartmentManagerAssignment.objects
            .select_for_update()
            .filter(
                pk=assignment_id,
                governance__organization_id=actor.organization_id,
                department__organization_id=actor.organization_id,
                person__organization_id=actor.organization_id,
            )
            .first()
        )

        if assignment is None:
            raise WorkflowError(
                "انتصاب یافت نشد",
                "not_found",
            )

        return assignment

    @classmethod
    @transaction.atomic
    def issue(cls, assignment_id, actor, email=None):

        email = ""

        assignment = cls.get_locked_assignment(
            assignment_id,
            actor,
        )

        if assignment.status not in ["pending", "active"]:
            raise WorkflowError(
                "انتصاب جاری نیست",
                "invalid_status",
            )

        if assignment.governance.status not in [
            "draft",
            "submitted",
            "approved",
            "active",
        ]:
            raise WorkflowError(
                "وضعیت پرونده برای صدور دعوت معتبر نیست",
                "invalid_status",
            )

        if assignment.governance.organization.status != "active":
            raise WorkflowError(
                "سازمان فعال نیست",
                "invalid_status",
            )

        if assignment.department.status == "inactive":
            raise WorkflowError(
                "واحد غیرفعال است",
                "invalid_status",
            )

        person = (
            OrganizationalPerson.objects
            .select_for_update()
            .get(pk=assignment.person_id)
        )

        if (
            not person.is_active
            or person.affiliation_type != "internal"
        ):
            raise StepValidationError({
                "personId": "شخص واجد شرایط دعوت نیست"
            })

        try:
            assignment.full_clean()
        except ValidationError as error:
            raise StepValidationError(error.message_dict)

        if person.user_account_id:
            raise StepValidationError({
                "personId": "این شخص دارای حساب کاربری است"
            })

        # Email is collected during account registration.

        now = timezone.now()

        # Expire outdated invitations.

        DepartmentManagerInvitation.objects.filter(
            assignment=assignment,
            status="pending",
            expires_at__lte=now,
        ).update(status="expired")

        # Revoke any previous usable invitation.

        DepartmentManagerInvitation.objects.filter(
            assignment=assignment,
            status="pending",
        ).update(
            status="revoked",
            revoked_at=now,
            revoked_by=actor,
        )

        raw_token = secrets.token_urlsafe(32)

        invitation = DepartmentManagerInvitation.objects.create(
            assignment=assignment,
            token_hash=cls.hash_token(raw_token),
            invited_email=email,
            status="pending",
            issued_by=actor,
            expires_at=now + timedelta(
                days=INVITATION_VALIDITY_DAYS
            ),
        )

        return invitation, raw_token

    @classmethod
    @transaction.atomic
    def revoke(cls, assignment_id, actor):

        assignment = cls.get_locked_assignment(
            assignment_id,
            actor,
        )

        now = timezone.now()

        DepartmentManagerInvitation.objects.filter(
            assignment=assignment,
            status="pending",
            expires_at__lte=now,
        ).update(status="expired")

        count = DepartmentManagerInvitation.objects.filter(
            assignment=assignment,
            status="pending",
        ).update(
            status="revoked",
            revoked_at=now,
            revoked_by=actor,
        )

        return count

    @classmethod
    def find_usable(cls, raw_token):

        if (
            not isinstance(raw_token, str)
            or not 32 <= len(raw_token) <= 128
        ):
            return None

        return (
            DepartmentManagerInvitation.objects
            .select_related(
                "assignment__governance__organization",
                "assignment__department",
                "assignment__person",
            )
            .filter(
                token_hash=cls.hash_token(raw_token),
                status="pending",
                expires_at__gt=timezone.now(),
                assignment__status__in=["pending", "active"],
                assignment__governance__status__in=[
                    "draft",
                    "submitted",
                    "approved",
                    "active",
                ],
                assignment__governance__organization__status="active",
                assignment__person__is_active=True,
                assignment__person__affiliation_type="internal",
                assignment__person__user_account__isnull=True,
            )
            .exclude(
                assignment__department__status="inactive"
            )
            .first()
        )
