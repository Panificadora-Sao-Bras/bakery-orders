from django.contrib import admin

from .models import Customer, Order, OrderItem, Product


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ("name", "phone", "total_debt_display")
    search_fields = ("name", "phone")

    @admin.display(description="Total debt")
    def total_debt_display(self, obj):
        return obj.total_debt


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("name", "price")
    search_fields = ("name",)


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 1
    autocomplete_fields = ("product",)
    fields = ("product", "quantity", "unit_price", "line_total_display")
    readonly_fields = ("line_total_display",)

    @admin.display(description="Line total")
    def line_total_display(self, obj):
        if not obj.pk:
            return "-"
        return obj.line_total


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("id", "customer", "status", "total_value", "created_at")
    list_filter = ("status", "created_at")
    search_fields = ("customer__name", "customer__phone")
    autocomplete_fields = ("customer",)
    inlines = (OrderItemInline,)
    readonly_fields = ("total_value", "created_at", "updated_at")


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):
    list_display = ("order", "product", "quantity", "unit_price", "line_total_display")
    autocomplete_fields = ("order", "product")

    @admin.display(description="Line total")
    def line_total_display(self, obj):
        return obj.line_total
