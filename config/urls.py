from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path

def project_root(request):
    return JsonResponse(
        {
            "message": "Bakery API server is running.",
            "api_base": "/api/",
            "admin": "/admin/",
            "frontend_dev": "Run Vite frontend on http://127.0.0.1:5173",
        }
    )

urlpatterns = [
    path("", project_root, name="project-root"),
    path("admin/", admin.site.urls),
    path("api/", include("bakery.urls")),
    path("api/financial/", include("financial.urls")),
]
