"""REST API adapter for VIAM establishment workflow."""

from functools import wraps

from rest_framework import status
from rest_framework.response import Response

from .establishment_workflow import WorkflowError
from .establishment_validators import StepValidationError


ERROR_STATUS = {
    "not_found": status.HTTP_404_NOT_FOUND,
    "permission_denied": status.HTTP_403_FORBIDDEN,
    "organization_required": status.HTTP_409_CONFLICT,
    "invalid_status": status.HTTP_409_CONFLICT,
    "invalid_step": status.HTTP_400_BAD_REQUEST,
    "invalid_payload": status.HTTP_400_BAD_REQUEST,
    "step_conflict": status.HTTP_409_CONFLICT,
    "already_completed": status.HTTP_409_CONFLICT,
    "reconciliation_required": status.HTTP_409_CONFLICT,
    "incomplete_steps": status.HTTP_409_CONFLICT,
    "rejection_reason_required": status.HTTP_400_BAD_REQUEST,
}


def workflow_endpoint(func):
    @wraps(func)
    def wrapped(*args, **kwargs):
        try:
            return func(*args, **kwargs)

        except StepValidationError as error:
            return Response(
                {
                    "success": False,
                    "code": "validation_error",
                    "error": "اطلاعات مرحله معتبر نیست",
                    "fields": error.errors,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        except WorkflowError as error:
            return Response(
                {
                    "success": False,
                    "code": error.code,
                    "error": error.message,
                },
                status=ERROR_STATUS.get(
                    error.code,
                    status.HTTP_400_BAD_REQUEST,
                ),
            )

    return wrapped
