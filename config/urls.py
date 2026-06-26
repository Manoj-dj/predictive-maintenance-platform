"""
config/urls.py — Main URL router.
Connects all app-level url files.
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    # Django admin panel
    path('django-admin/', admin.site.urls),

    # API routes
    path('api/auth/', include('accounts.urls')),
    path('api/predictions/', include('predictions.urls')),
    path('api/machines/', include('machines.urls')),
    path('api/dashboard/', include('dashboard.urls')),

    # Frontend HTML pages (served by dashboard app)
    path('', include('dashboard.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)