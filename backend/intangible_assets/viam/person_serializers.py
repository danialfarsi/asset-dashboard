from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from rest_framework import serializers

from accounts.models import Department
from ..viam_models import OrganizationalPerson


class OrganizationalPersonSerializer(serializers.ModelSerializer):

    department_name = serializers.CharField(
        source="department.name",
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = OrganizationalPerson

        fields = [
            "id",
            "organization",
            "full_name",
            "position",
            "affiliation_type",
            "user_account",
            "department",
            "department_name",
            "is_active",
            "created_by",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "organization",
            "is_active",
            "created_by",
            "created_at",
            "updated_at",
        ]

    def get_fields(self):
        fields = super().get_fields()

        request = self.context.get("request")
        user = getattr(request, "user", None)
        org_id = getattr(user, "organization_id", None)

        users = get_user_model().objects.none()
        departments = Department.objects.none()

        if org_id:
            users = get_user_model().objects.filter(
                organization_id=org_id,
                is_active=True,
            ).exclude(role="super_admin")

            departments = Department.objects.filter(
                organization_id=org_id,
            ).exclude(status="inactive")

        fields["user_account"].queryset = users
        fields["department"].queryset = departments

        return fields

    def validate(self, attrs):
        user = self.context["request"].user

        if not user.organization_id:
            raise serializers.ValidationError(
                "سازمان کاربر مشخص نیست."
            )

        instance = self.instance

        def value(field, default=None):
            return attrs.get(
                field,
                getattr(instance, field, default)
            )

        account = value("user_account")
        department = value("department")
        affiliation = value("affiliation_type", "internal")

        if account:
            if (
                account.organization_id != user.organization_id
                or not account.is_active
                or account.role == "super_admin"
            ):
                raise serializers.ValidationError({
                    "user_account": "حساب کاربری معتبر نیست."
                })

        if department:
            if department.organization_id != user.organization_id:
                raise serializers.ValidationError({
                    "department": "واحد متعلق به سازمان نیست."
                })

        if affiliation == "external" and (account or department):
            raise serializers.ValidationError({
                "affiliation_type": (
                    "شخص برون‌سازمانی نباید به حساب یا واحد "
                    "داخلی سازمان متصل باشد."
                )
            })

        return attrs

    def persist(self, person):
        try:
            with transaction.atomic():
                person.full_clean()
                person.save()

        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.message_dict)

        except IntegrityError:
            raise serializers.ValidationError({
                "detail": "تعارض در ثبت اطلاعات شخص."
            })

        return person

    def create(self, validated_data):
        return self.persist(
            OrganizationalPerson(**validated_data)
        )

    def update(self, instance, validated_data):
        for field, value in validated_data.items():
            setattr(instance, field, value)

        return self.persist(instance)
