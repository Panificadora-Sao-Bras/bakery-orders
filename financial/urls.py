from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    GenerateMonthlyReportView,
    InvoiceViewSet,
    MonthlyReportViewSet,
    OutstandingView,
    PaymentViewSet,
    PendingInvoicesView,
    ReceivedView,
    RevenueView,
)

router = DefaultRouter()
router.register("invoices", InvoiceViewSet, basename="financial-invoice")
router.register("payments", PaymentViewSet, basename="financial-payment")
router.register("monthly-reports", MonthlyReportViewSet, basename="financial-monthly-report")

urlpatterns = [
    path("", include(router.urls)),
    path("revenue/", RevenueView.as_view(), name="financial-revenue"),
    path("received/", ReceivedView.as_view(), name="financial-received"),
    path("outstanding/", OutstandingView.as_view(), name="financial-outstanding"),
    path("invoices/pending/", PendingInvoicesView.as_view(), name="financial-pending-invoices"),
    path("monthly-reports/generate/", GenerateMonthlyReportView.as_view(), name="financial-generate-monthly-report"),
]
