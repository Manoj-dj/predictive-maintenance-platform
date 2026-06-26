# dashboard/urls.py
from django.urls import path
from .views import (
    login_page,
    operator_dashboard_page,
    admin_dashboard_page,
    DashboardStatsView,
    EDADataView,
    OperatorStatsView,
)

urlpatterns = [
    # HTML pages
    path('', login_page, name='login_page'),
    path('operator/', operator_dashboard_page, name='operator_dashboard'),
    path('admin-panel/', admin_dashboard_page, name='admin_dashboard'),

    # REST API
    path('stats/', DashboardStatsView.as_view(), name='dashboard_stats'),
    path('eda/', EDADataView.as_view(), name='eda_data'),
    path('operator-stats/', OperatorStatsView.as_view(), name='operator_stats'),
]