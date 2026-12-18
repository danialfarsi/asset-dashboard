from rest_framework import serializers
from .viam_models import *


class EstablishmentRequestSerializer(serializers.ModelSerializer):

    def validate_business_case(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError(
                "ساختار اطلاعات توجیه استقرار نامعتبر است"
            )

        choices = {
            "drivers": {
                "discovery", "valuation", "knowledge",
                "protection", "commercialization", "strategy"
            },
            "goals": {
                "registry", "valuation", "protection",
                "development", "enterprise_value"
            }
        }

        errors = {}

        for field, allowed in choices.items():
            items = value.get(field)

            if (
                not isinstance(items, list)
                or not items
                or not all(
                    isinstance(i, str) and i in allowed
                    for i in items
                )
                or len(items) != len(set(items))
            ):
                errors[field] = "حداقل یک گزینه معتبر انتخاب کنید"

        maturity = value.get("maturity")
        scope = value.get("scope")

        if maturity not in [
            "none", "informal", "partial", "formal"
        ]:
            errors["maturity"] = "وضعیت فعلی را مشخص کنید"

        if scope not in [
            "enterprise", "departments", "pilot"
        ]:
            errors["scope"] = "دامنه استقرار را مشخص کنید"

        if errors:
            raise serializers.ValidationError(errors)

        return {
            "drivers": value["drivers"],
            "goals": value["goals"],
            "maturity": maturity,
            "scope": scope,
        }

    def validate(self, attrs):
        if self.instance is None and not attrs.get("business_case"):
            raise serializers.ValidationError({
                "business_case": "اطلاعات توجیه استقرار الزامی است"
            })

        return attrs

    step_display = serializers.CharField(
        source='get_step_display', read_only=True
    )
    status_display = serializers.CharField(
        source='get_status_display', read_only=True
    )
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    organization_name = serializers.CharField(source='organization.name', read_only=True)
    
    class Meta:
        model = EstablishmentRequest
        fields = '__all__'
        read_only_fields = [
            'created_by',
            'created_at',
            'organization',
            'status',
            'current_step',
        ]


class IAMCharterSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    
    class Meta:
        model = IAMCharter
        fields = '__all__'
        read_only_fields = ['created_by', 'created_at']


class IAMRepresentativeSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    
    class Meta:
        model = IAMRepresentative
        fields = '__all__'


class RACIMatrixSerializer(serializers.ModelSerializer):
    activity_display = serializers.CharField(source='get_activity_display', read_only=True)
    role_display = serializers.CharField(source='get_role_display', read_only=True)
    resp_display = serializers.CharField(source='get_responsibility_display', read_only=True)
    
    class Meta:
        model = RACIMatrix
        fields = '__all__'
        read_only_fields = ['created_at']


class OperationalModelSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    
    class Meta:
        model = OperationalModel
        fields = '__all__'
        read_only_fields = ['created_by', 'created_at']


class VIAMPilotSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.get_full_name', read_only=True)
    
    class Meta:
        model = VIAMPilot
        fields = '__all__'
        read_only_fields = ['created_by', 'created_at']
