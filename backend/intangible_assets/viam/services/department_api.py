"""API helpers for VIAM department appointments and invitations."""

from django.utils import timezone

from ...viam_models import DepartmentManagerAssignment

from .department_assignment import DepartmentAssignmentService
from .department_invitation import DepartmentInvitationService
from .establishment_workflow import WorkflowError
from .establishment_validators import StepValidationError


def serialize_assignment(assignment):

    invitation = assignment.invitations.order_by(
        "-issued_at", "-id"
    ).first()

    invitation_data = None

    if invitation:
        status = invitation.status

        if (
            status == "pending"
            and invitation.expires_at <= timezone.now()
        ):
            status = "expired"

        invitation_data = {
            "id": invitation.pk,
            "status": status,
            "email": invitation.invited_email,
            "issuedAt": invitation.issued_at,
            "expiresAt": invitation.expires_at,
            "acceptedAt": invitation.accepted_at,
        }

    return {
        "id": assignment.pk,
        "department": {
            "id": assignment.department_id,
            "name": assignment.department.name,
            "code": assignment.department.code,
        },
        "person": {
            "id": assignment.person_id,
            "fullName": assignment.person.full_name,
            "position": assignment.person.position,
            "hasAccount": bool(
                assignment.person.user_account_id
            ),
        },
        "status": assignment.status,
        "appointedAt": assignment.appointed_at,
        "invitation": invitation_data,
    }


def ensure_admin(governance, actor):

    if (
        not actor.is_authenticated
        or not actor.is_active
        or actor.role != "org_admin"
        or not actor.organization_id
        or actor.organization_id != governance.organization_id
    ):
        raise WorkflowError(
            "دسترسی مجاز نیست",
            "permission_denied",
        )


def validate_body(data):

    if not isinstance(data, dict):
        raise StepValidationError({
            "payload": "ساختار درخواست معتبر نیست"
        })


def get_assignment(governance, actor, assignment_id):

    ensure_admin(governance, actor)

    DepartmentAssignmentService.validate_id(
        assignment_id,
        "assignmentId",
    )

    assignment = (
        DepartmentManagerAssignment.objects
        .filter(
            pk=assignment_id,
            governance=governance,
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


def list_assignments(governance, actor):

    ensure_admin(governance, actor)

    assignments = (
        governance.department_assignments
        .filter(
            status__in=["pending", "active"],
            department__organization_id=actor.organization_id,
            person__organization_id=actor.organization_id,
        )
        .select_related("department", "person")
    )

    return {
        "assignments": [
            serialize_assignment(item)
            for item in assignments
        ]
    }


def appoint_manager(governance, actor, data):

    ensure_admin(governance, actor)
    validate_body(data)

    assignment, created = (
        DepartmentAssignmentService.appoint(
            governance.pk,
            actor,
            data.get("departmentId"),
            data.get("personId"),
        )
    )

    return {
        "success": True,
        "created": created,
        "assignment": serialize_assignment(assignment),
    }


def issue_invitation(governance, actor, data):

    validate_body(data)

    assignment = get_assignment(
        governance,
        actor,
        data.get("assignmentId"),
    )

    invitation, token = DepartmentInvitationService.issue(
        assignment.pk,
        actor,
    )

    return {
        "success": True,
        "invitationId": invitation.pk,
        "invitePath": f"/invite/{token}",
        "expiresAt": invitation.expires_at,
        "assignment": serialize_assignment(assignment),
    }


def revoke_invitation(governance, actor, data):

    validate_body(data)

    assignment = get_assignment(
        governance,
        actor,
        data.get("assignmentId"),
    )

    count = DepartmentInvitationService.revoke(
        assignment.pk,
        actor,
    )

    return {
        "success": True,
        "revoked": bool(count),
        "assignment": serialize_assignment(assignment),
    }
