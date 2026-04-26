from decimal import Decimal

from django.db.models import Sum
from django.db.models.functions import Coalesce
from rest_framework import viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Customer, Order, Product
from .serializers import CustomerSerializer, OrderSerializer, ProductSerializer


class CustomerViewSet(viewsets.ModelViewSet):
    queryset = Customer.objects.all()
    serializer_class = CustomerSerializer


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.all()
    serializer_class = ProductSerializer


class OrderViewSet(viewsets.ModelViewSet):
    queryset = Order.objects.select_related("customer").prefetch_related("items__product")
    serializer_class = OrderSerializer


class DashboardView(APIView):
    def get(self, request):
        total_sales = Order.objects.filter(status=Order.Status.PAID).aggregate(
            total=Coalesce(Sum("total_value"), Decimal("0.00"))
        )["total"]
        total_open_debt = Order.objects.filter(status=Order.Status.OPEN).aggregate(
            total=Coalesce(Sum("total_value"), Decimal("0.00"))
        )["total"]
        data = {
            "total_sales": total_sales,
            "total_open_debt": total_open_debt,
        }
        return Response(data)
