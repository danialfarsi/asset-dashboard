from rest_framework import serializers
from .models import User, Organization, Department


class OrganizationSerializer(serializers.ModelSerializer):
    sub_type_display = serializers.CharField(source='get_sub_type_display', read_only=True)

    class Meta:
        model = Organization
        fields = ['id', 'name', 'code', 'sub_type', 'sub_type_display', 'created_at']


class DepartmentSerializer(serializers.ModelSerializer):
    organization = OrganizationSerializer(read_only=True)
    organization_id = serializers.IntegerField(source='organization.id', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    
    class Meta:
        model = Department
        fields = [
            'id', 'name', 'code',
            'organization', 'organization_id',
            'status', 'status_display',
            'invite_token', 'invite_used', 'invite_created_at',
            'created_at',
        ]
        read_only_fields = [
            'id', 'organization', 'status',
            'invite_token', 'invite_used', 'invite_created_at',
            'created_at',
        ]


    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        user = getattr(request, "user", None)

        authorized = (
            user is not None
            and user.is_authenticated
            and user.is_active
            and (
                user.role == "super_admin"
                or (
                    user.role == "org_admin"
                    and user.organization_id == instance.organization_id
                )
            )
        )

        if not authorized:
            data.pop("invite_token", None)
            data.pop("invite_created_at", None)

        return data


class UserSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(source='organization.name', read_only=True)
    department_name = serializers.CharField(source='department.name', read_only=True)
    role_display = serializers.CharField(source='get_role_display', read_only=True)
    
    department_id = serializers.IntegerField(source='department.id', read_only=True, allow_null=True)
    organization_id = serializers.IntegerField(source='organization.id', read_only=True, allow_null=True)
    
    class Meta:
        model = User
        fields = [
            'id', 'email', 'username', 'first_name', 'last_name',
            'role', 'role_display',
            'organization', 'organization_id', 'organization_name',
            'department', 'department_id', 'department_name',
            'is_active', 'date_joined', 'last_login'
        ]
        read_only_fields = ['id', 'date_joined', 'last_login']


class UserCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    
    class Meta:
        model = User
        fields = [
            'email', 'username', 'password', 'first_name', 'last_name',
            'role', 'organization', 'department'
        ]
    
    def create(self, validated_data):
        password = validated_data.pop('password')
        user = User.objects.create_user(**validated_data)
        user.set_password(password)
        user.save()
        return user


class UserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            'email', 'username', 'first_name', 'last_name',
            'role', 'organization', 'department', 'is_active'
        ]
        read_only_fields = ['id', 'date_joined', 'last_login']
