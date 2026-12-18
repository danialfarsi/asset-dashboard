from rest_framework import viewsets, permissions
from rest_framework.exceptions import PermissionDenied
from rest_framework.decorators import action
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from .serializers import UserSerializer

User = get_user_model()

class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        
        if user.role == 'super_admin':
            return User.objects.all()
        elif user.role == 'org_admin':
            return User.objects.filter(organization=user.organization)
        else:  # org_user
            return User.objects.filter(id=user.id)


    def perform_create(self, serializer):
        if self.request.user.role != "super_admin":
            raise PermissionDenied(
                "ایجاد حساب سازمانی باید از مسیر دعوت انجام شود"
            )

        serializer.save()

    def perform_update(self, serializer):
        actor = self.request.user
        target = serializer.instance

        if actor.role == "super_admin":
            serializer.save()
            return

        if actor.pk != target.pk:
            raise PermissionDenied(
                "ویرایش مستقیم حساب سایر کاربران مجاز نیست"
            )

        allowed_fields = {"first_name", "last_name"}

        if set(self.request.data.keys()) - allowed_fields:
            raise PermissionDenied(
                "تغییر مستقیم نقش، سازمان، واحد یا وضعیت حساب مجاز نیست"
            )

        serializer.save()

    def perform_destroy(self, instance):
        if self.request.user.role != "super_admin":
            raise PermissionDenied(
                "حذف مستقیم حساب کاربری مجاز نیست"
            )

        instance.delete()
