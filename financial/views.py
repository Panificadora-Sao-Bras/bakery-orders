from datetime import date

from rest_framework import viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Invoice, MonthlyReport, Payment
from .serializers import (
    InvoiceSerializer,
    MonthlyReportSerializer,
    PaymentSerializer,
    PendingInvoiceSerializer,
)
from .services import (
    generate_monthly_report,
    get_invoices_with_pending_payments,
    get_monthly_received,
    get_monthly_revenue,
    get_outstanding_amount,
)


def _parse_month_year(request):
    today = date.today()
    month = int(request.query_params.get("month", today.month))
    year = int(request.query_params.get("year", today.year))
    return month, year


class InvoiceViewSet(viewsets.ModelViewSet):
    queryset = Invoice.objects.prefetch_related("payments")
    serializer_class = InvoiceSerializer


class PaymentViewSet(viewsets.ModelViewSet):
    queryset = Payment.objects.select_related("invoice")
    serializer_class = PaymentSerializer


class RevenueView(APIView):
    def get(self, request):
        month, year = _parse_month_year(request)
        return Response(
            {
                "month": month,
                "year": year,
                "total_invoiced": get_monthly_revenue(month, year),
            }
        )


class ReceivedView(APIView):
    def get(self, request):
        month, year = _parse_month_year(request)
        return Response(
            {
                "month": month,
                "year": year,
                "total_received": get_monthly_received(month, year),
            }
        )


class OutstandingView(APIView):
    def get(self, request):
        return Response({"total_outstanding": get_outstanding_amount()})


class PendingInvoicesView(APIView):
    def get(self, request):
        pending = get_invoices_with_pending_payments()
        serializer = PendingInvoiceSerializer(pending, many=True)
        return Response(serializer.data)


class MonthlyReportViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = MonthlyReport.objects.all()
    serializer_class = MonthlyReportSerializer


class GenerateMonthlyReportView(APIView):
    def post(self, request):
        month, year = _parse_month_year(request)
        report = generate_monthly_report(month, year)
        return Response(MonthlyReportSerializer(report).data)
