from django.db import transaction
from rest_framework import serializers

from .models import Customer, Order, OrderItem, Product


class CustomerSerializer(serializers.ModelSerializer):
    total_debt = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Customer
        fields = ("id", "name", "phone", "notes", "total_debt")


class ProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = ("id", "name", "price")


class OrderItemReadSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = ("id", "product", "product_name", "quantity", "unit_price", "line_total")


class OrderItemWriteSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1)
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2, required=False)


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemReadSerializer(many=True, read_only=True)
    items_input = OrderItemWriteSerializer(many=True, write_only=True, required=False)

    class Meta:
        model = Order
        fields = (
            "id",
            "customer",
            "status",
            "total_value",
            "created_at",
            "updated_at",
            "items",
            "items_input",
        )
        read_only_fields = ("total_value", "created_at", "updated_at")

    @transaction.atomic
    def create(self, validated_data):
        items_data = validated_data.pop("items_input", [])
        order = Order.objects.create(**validated_data)
        self._replace_items(order, items_data)
        return order

    @transaction.atomic
    def update(self, instance, validated_data):
        items_data = validated_data.pop("items_input", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if items_data is not None:
            instance.items.all().delete()
            self._replace_items(instance, items_data)
        else:
            instance.recalculate_total()
        return instance

    def _replace_items(self, order, items_data):
        for item in items_data:
            try:
                product = Product.objects.get(pk=item["product_id"])
            except Product.DoesNotExist as exc:
                raise serializers.ValidationError(
                    {"items_input": f"Product {item['product_id']} does not exist."}
                ) from exc
            unit_price = item.get("unit_price", product.price)
            OrderItem.objects.create(
                order=order,
                product=product,
                quantity=item["quantity"],
                unit_price=unit_price,
            )
        order.recalculate_total()
