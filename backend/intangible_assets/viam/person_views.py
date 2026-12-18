from rest_framework import filters, mixins, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError

from django.db import transaction

from ..viam_models import OrganizationalPerson
from .person_serializers import OrganizationalPersonSerializer


class PersonRegistryPermission(BasePermission):

    def has_permission(self, request, view):
        user = request.user

        if not (
            user.is_authenticated
            and user.is_active
            and user.organization_id
        ):
            return False

        if user.role == "org_admin":
            return True

        if user.role == "org_user":
            return view.action in ["list", "retrieve"]

        return False


class PersonPagination(PageNumberPagination):
    page_size = 30
    page_size_query_param = "page_size"
    max_page_size = 100


class OrganizationalPersonViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):

    serializer_class = OrganizationalPersonSerializer

    permission_classes = [
        IsAuthenticated,
        PersonRegistryPermission,
    ]

    pagination_class = PersonPagination

    http_method_names = [
        "get", "post", "patch", "head", "options"
    ]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "full_name",
        "position",
        "department__name",
    ]

    ordering_fields = [
        "full_name",
        "created_at",
        "updated_at",
    ]

    ordering = ["full_name", "id"]

    def get_queryset(self):
        user = self.request.user

        if not getattr(user, "organization_id", None):
            return OrganizationalPerson.objects.none()

        queryset = OrganizationalPerson.objects.filter(
            organization_id=user.organization_id,
        ).select_related(
            "department",
            "user_account",
        )

        if self.action == "list":
            active = self.request.query_params.get("active")

            if active == "true":
                queryset = queryset.filter(is_active=True)

            elif active == "false":
                queryset = queryset.filter(is_active=False)

            elif active is not None:
                raise ValidationError({
                    "active": "مقدار باید true یا false باشد."
                })

        return queryset

    def perform_create(self, serializer):
        serializer.save(
            organization_id=self.request.user.organization_id,
            created_by=self.request.user,
        )

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        return super().partial_update(
            request, *args, **kwargs
        )

    @action(
        detail=False,
        methods=["get"],
        url_path="available_accounts",
    )
    def available_accounts(self, request):
        from django.contrib.auth import get_user_model
        from django.db.models import Q

        accounts = get_user_model().objects.filter(
            organization_id=request.user.organization_id,
            is_active=True,
            viam_person_identity__isnull=True,
        ).exclude(
            role="super_admin",
        ).select_related("department").order_by(
            "first_name", "last_name", "id"
        )

        search = request.query_params.get("search", "").strip()

        if search:
            accounts = accounts.filter(
                Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(username__icontains=search)
            )

        page = self.paginate_queryset(accounts)

        rows = [
            {
                "id": account.id,
                "full_name": (
                    account.get_full_name()
                    or account.username
                ),
                "department_name": (
                    account.department.name
                    if account.department_id else None
                ),
            }
            for account in page
        ]

        return self.get_paginated_response(rows)

    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        person = self.get_object()
        person.is_active = False
        person.save(update_fields=["is_active", "updated_at"])

        return Response(self.get_serializer(person).data)

    @action(detail=True, methods=["post"])
    def reactivate(self, request, pk=None):
        person = self.get_object()
        person.is_active = True
        person.save(update_fields=["is_active", "updated_at"])

        return Response(self.get_serializer(person).data)
