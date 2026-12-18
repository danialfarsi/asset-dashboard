from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.utils import timezone
from .viam_models import *
from .viam_serializers import *



from .viam.services.establishment_workflow import (
    EstablishmentWorkflow as Workflow,
    WorkflowError,
    TOTAL_STEPS,
)

from .viam.services.workflow_api import workflow_endpoint

from rest_framework.exceptions import PermissionDenied


class EstablishmentRequestViewSet(viewsets.ModelViewSet):

    queryset = EstablishmentRequest.objects.all()
    serializer_class = EstablishmentRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    http_method_names = [
        "get", "post", "head", "options"
    ]

    def get_queryset(self):
        return Workflow.scoped_queryset(
            self.request.user
        )

    def perform_create(self, serializer):
        user = self.request.user

        if (
            not user.is_active
            or user.role != "org_admin"
            or not user.organization_id
        ):
            raise PermissionDenied(
                "فقط مدیر سازمان معتبر می‌تواند درخواست ثبت کند"
            )

        serializer.save(
            created_by=user,
            organization_id=user.organization_id,
            status="draft",
            current_step=1,
        )

    @staticmethod
    def parse_step_request(request):
        if not isinstance(request.data, dict):
            raise WorkflowError(
                "ساختار درخواست نامعتبر است",
                "invalid_payload",
            )

        step_number = request.data.get("step_number")
        payload = request.data.get("payload")

        if type(step_number) is not int:
            raise WorkflowError(
                "شماره مرحله الزامی است",
                "invalid_step",
            )

        if not isinstance(payload, dict):
            raise WorkflowError(
                "اطلاعات مرحله نامعتبر است",
                "invalid_payload",
            )

        return step_number, payload

    @action(detail=True, methods=["get"], url_path="steps")
    def steps(self, request, pk=None):
        governance = self.get_object()

        return Response({
            "governance_id": governance.pk,
            "title": governance.title,
            "status": governance.status,
            "status_display": governance.get_status_display(),
            "current_step": governance.current_step,
            "steps": Workflow.get_steps(governance),
            "progress": Workflow.get_progress(governance),
        })

    @action(
        detail=True,
        methods=["post"],
        url_path="governance_recommendation",
    )
    @workflow_endpoint
    def governance_recommendation(self, request, pk=None):
        from .viam.services.governance_engine import (
            evaluate_for_request,
        )

        governance = self.get_object()
        Workflow.ensure_can_manage(governance, request.user)

        if governance.current_step != 3:
            raise WorkflowError(
                "درخواست در مرحله انتخاب حکمرانی نیست",
                "step_conflict",
            )

        previous = set(
            governance.step_records.filter(
                is_completed=True,
                step_number__in=[1, 2],
            ).values_list("step_number", flat=True)
        )

        if previous != {1, 2}:
            raise WorkflowError(
                "مراحل قبلی باید تکمیل شوند",
                "reconciliation_required",
            )

        if not isinstance(request.data, dict):
            raise WorkflowError(
                "ساختار درخواست نامعتبر است",
                "invalid_payload",
            )

        result = evaluate_for_request(
            governance,
            request.data.get("assessment"),
        )

        return Response(result)

    @action(
        detail=True,
        methods=["get"],
        url_path="placement_recommendation",
    )
    @workflow_endpoint
    def placement_recommendation(self, request, pk=None):
        from .viam.services.placement_engine import (
            evaluate_for_request,
        )

        governance = self.get_object()
        Workflow.ensure_can_manage(governance, request.user)

        if governance.current_step != 4:
            raise WorkflowError(
                "درخواست در مرحله تعیین جایگاه نیست",
                "step_conflict",
            )

        previous = set(
            governance.step_records.filter(
                is_completed=True,
                step_number__in=[1, 2, 3],
            ).values_list("step_number", flat=True)
        )

        if previous != {1, 2, 3}:
            raise WorkflowError(
                "مراحل قبلی باید تکمیل شوند",
                "reconciliation_required",
            )

        return Response(evaluate_for_request(governance))

    @action(
        detail=True,
        methods=["get"],
        url_path="charter_draft",
    )
    @workflow_endpoint
    def charter_draft(self, request, pk=None):
        from .viam.services.charter_engine import (
            generate_for_request,
        )

        governance = self.get_object()
        Workflow.ensure_can_manage(governance, request.user)

        if governance.current_step != 5:
            raise WorkflowError(
                "درخواست در مرحله تدوین منشور نیست",
                "step_conflict",
            )

        return Response(generate_for_request(governance))

    @action(
        detail=True,
        methods=["get"],
        url_path="committee_recommendation",
    )
    @workflow_endpoint
    def committee_recommendation(self, request, pk=None):
        from .viam.services.committee_engine import (
            evaluate_for_request,
        )

        governance = self.get_object()

        Workflow.ensure_can_manage(
            governance,
            request.user,
        )

        if governance.current_step != 6:
            raise WorkflowError(
                "درخواست در مرحله تشکیل کمیته نیست",
                "step_conflict",
            )

        previous = set(
            governance.step_records.filter(
                is_completed=True,
                step_number__in=range(1, 6),
            ).values_list("step_number", flat=True)
        )

        if previous != set(range(1, 6)):
            raise WorkflowError(
                "مراحل قبلی باید تکمیل شوند",
                "reconciliation_required",
            )

        return Response(
            evaluate_for_request(governance)
        )

    @action(
        detail=True,
        methods=["get"],
        url_path="manager_profile",
    )
    @workflow_endpoint
    def manager_profile(self, request, pk=None):
        from .viam.services.manager_engine import build_profile

        governance = self.get_object()
        Workflow.ensure_can_manage(governance, request.user)

        if governance.current_step != 7:
            raise WorkflowError(
                "درخواست در مرحله تعیین مدیر نیست",
                "step_conflict",
            )

        return Response(build_profile(governance))

    @action(
        detail=True,
        methods=["post"],
        url_path="manager_appointment_preview",
    )
    @workflow_endpoint
    def manager_appointment_preview(self, request, pk=None):
        from .viam.services.manager_engine import build_appointment

        governance = self.get_object()
        Workflow.ensure_can_manage(governance, request.user)

        if governance.current_step != 7:
            raise WorkflowError(
                "درخواست در مرحله تعیین مدیر نیست",
                "step_conflict",
            )

        return Response(
            build_appointment(
                governance,
                request.data,
                require_acceptance=False,
            )
        )


    @action(
        detail=True,
        methods=["get"],
        url_path="organizational_structure",
    )
    @workflow_endpoint
    def organizational_structure(self, request, pk=None):
        from .viam.services.organizational_structure_engine import (
            evaluate_for_request,
        )

        governance = self.get_object()

        Workflow.ensure_can_manage(
            governance,
            request.user,
        )

        if governance.current_step != 8:
            raise WorkflowError(
                "پرونده در مرحله معرفی واحدهای سازمانی نیست",
                "step_conflict",
            )

        response = Response(
            evaluate_for_request(governance)
        )

        response["Cache-Control"] = "no-store"

        return response

    @action(detail=True, methods=["get"])
    @workflow_endpoint
    def department_assignments(self, request, pk=None):
        from .viam.services.department_api import list_assignments

        return Response(
            list_assignments(
                self.get_object(),
                request.user,
            )
        )

    @action(detail=True, methods=["post"])
    @workflow_endpoint
    def appoint_department_manager(self, request, pk=None):
        from .viam.services.department_api import appoint_manager

        result = appoint_manager(
            self.get_object(),
            request.user,
            request.data,
        )

        return Response(
            result,
            status=201 if result["created"] else 200,
        )

    @action(detail=True, methods=["post"])
    @workflow_endpoint
    def issue_department_invite(self, request, pk=None):
        from .viam.services.department_api import issue_invitation

        result = issue_invitation(
            self.get_object(),
            request.user,
            request.data,
        )

        response = Response(result, status=201)
        response["Cache-Control"] = "no-store"

        return response

    @action(detail=True, methods=["post"])
    @workflow_endpoint
    def revoke_department_invite(self, request, pk=None):
        from .viam.services.department_api import revoke_invitation

        return Response(
            revoke_invitation(
                self.get_object(),
                request.user,
                request.data,
            )
        )

    @action(detail=True, methods=["post"])
    @workflow_endpoint
    def cancel_department_manager(self, request, pk=None):
        from .viam.services.department_assignment import (
            DepartmentAssignmentService,
        )

        governance = self.get_object()

        if not isinstance(request.data, dict):
            raise WorkflowError(
                "ساختار درخواست نامعتبر است",
                "invalid_payload",
            )

        result = DepartmentAssignmentService.cancel(
            governance.pk,
            request.user,
            request.data.get("assignmentId"),
            request.data.get("reason"),
        )

        return Response(result)


    @action(detail=True, methods=["post"], url_path="save_step")
    @workflow_endpoint
    def save_step(self, request, pk=None):
        governance = self.get_object()

        step_number, payload = self.parse_step_request(
            request
        )

        record = Workflow.save_step(
            governance.pk,
            request.user,
            step_number,
            payload,
        )

        return Response({
            "success": True,
            "step_number": record.step_number,
            "is_completed": record.is_completed,
            "updated_at": record.updated_at,
        })

    @action(detail=True, methods=["post"], url_path="advance_step")
    @workflow_endpoint
    def advance_step(self, request, pk=None):
        governance = self.get_object()

        step_number, payload = self.parse_step_request(
            request
        )

        if step_number >= TOTAL_STEPS:
            raise WorkflowError(
                "مرحله نهایی باید از مسیر تکمیل انجام شود",
                "invalid_step",
            )

        result = Workflow.complete_step(
            governance.pk,
            request.user,
            step_number,
            payload,
        )

        result["success"] = True
        result["progress_percentage"] = result[
            "progress"
        ]["verified_progress_percentage"]

        return Response(result)

    @action(detail=True, methods=["post"], url_path="complete")
    @workflow_endpoint
    def complete(self, request, pk=None):
        governance = self.get_object()

        step_number, payload = self.parse_step_request(
            request
        )

        if step_number != TOTAL_STEPS:
            raise WorkflowError(
                "شماره مرحله نهایی نامعتبر است",
                "invalid_step",
            )

        result = Workflow.complete_step(
            governance.pk,
            request.user,
            step_number,
            payload,
        )

        result["success"] = True

        return Response(result)

    @action(detail=True, methods=["post"], url_path="submit")
    @workflow_endpoint
    def submit(self, request, pk=None):
        governance = self.get_object()

        result = Workflow.submit(
            governance.pk,
            request.user,
        )

        return Response({
            "success": True,
            "status": result.status,
            "id": result.pk,
            "message": "درخواست برای تأیید ارسال شد",
        })

    @action(detail=True, methods=["post"], url_path="submit_to_admin")
    def submit_to_admin(self, request, pk=None):
        return self.submit(request, pk=pk)

    @action(detail=True, methods=["post"], url_path="approve")
    @workflow_endpoint
    def approve(self, request, pk=None):
        governance = self.get_object()

        result = Workflow.approve(
            governance.pk,
            request.user,
        )

        return Response({
            "success": True,
            "status": result.status,
            "message": "درخواست تأیید شد",
        })

    @action(detail=True, methods=["post"], url_path="admin_approve")
    def admin_approve(self, request, pk=None):
        return self.approve(request, pk=pk)

    @action(detail=True, methods=["post"], url_path="admin_reject")
    @workflow_endpoint
    def admin_reject(self, request, pk=None):
        governance = self.get_object()

        reason = request.data.get("reason")

        result = Workflow.reject(
            governance.pk,
            request.user,
            reason,
        )

        return Response({
            "success": True,
            "status": result.status,
            "message": "درخواست رد شد",
        })

    @action(detail=True, methods=["get"], url_path="history")
    def history(self, request, pk=None):
        governance = self.get_object()

        records = governance.step_history.order_by(
            "-completed_at", "-pk"
        ).values(
            "id",
            "step_number",
            "step_title",
            "action_taken",
            "completed_by_id",
            "completed_at",
            "notes",
        )

        return Response({
            "governance_id": governance.pk,
            "history": list(records),
        })


# ==================== IAMCharterViewSet ====================
class IAMCharterViewSet(viewsets.ModelViewSet):
    queryset = IAMCharter.objects.all()
    serializer_class = IAMCharterSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == 'super_admin':
            return IAMCharter.objects.all()
        return IAMCharter.objects.filter(created_by=user)

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=['post'], url_path='approve')
    def approve(self, request, pk=None):
        charter = self.get_object()
        if request.user.role in ['super_admin', 'org_admin']:
            charter.status = 'approved'
            charter.save()
            return Response({'status': 'approved'})
        return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)

    @action(detail=True, methods=['post'], url_path='activate')
    def activate(self, request, pk=None):
        charter = self.get_object()
        if request.user.role in ['super_admin', 'org_admin']:
            charter.status = 'active'
            charter.save()
            return Response({'status': 'active'})
        return Response({'error': 'Permission denied'}, status=status.HTTP_403_FORBIDDEN)


# ==================== IAMRepresentativeViewSet ====================
class IAMRepresentativeViewSet(viewsets.ModelViewSet):
    queryset = IAMRepresentative.objects.all()
    serializer_class = IAMRepresentativeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == 'super_admin':
            return IAMRepresentative.objects.all()
        return IAMRepresentative.objects.filter(user=user)


# ==================== RACIMatrixViewSet ====================
class RACIMatrixViewSet(viewsets.ModelViewSet):
    queryset = RACIMatrix.objects.all()
    serializer_class = RACIMatrixSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return RACIMatrix.objects.all()


# ==================== OperationalModelViewSet ====================
class OperationalModelViewSet(viewsets.ModelViewSet):
    queryset = OperationalModel.objects.all()
    serializer_class = OperationalModelSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == 'super_admin':
            return OperationalModel.objects.all()
        return OperationalModel.objects.filter(created_by=user)

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


# ==================== VIAMPilotViewSet ====================
class VIAMPilotViewSet(viewsets.ModelViewSet):
    queryset = VIAMPilot.objects.all()
    serializer_class = VIAMPilotSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == 'super_admin':
            return VIAMPilot.objects.all()
        return VIAMPilot.objects.filter(created_by=user)

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=['post'], url_path='start')
    def start(self, request, pk=None):
        pilot = self.get_object()
        pilot.status = 'in_progress'
        pilot.start_date = timezone.now().date()
        pilot.save()
        return Response({'status': 'in_progress', 'start_date': pilot.start_date})

    @action(detail=True, methods=['post'], url_path='complete')
    def complete(self, request, pk=None):
        pilot = self.get_object()
        pilot.status = 'completed'
        pilot.end_date = timezone.now().date()
        pilot.save()
        return Response({'status': 'completed', 'end_date': pilot.end_date})
