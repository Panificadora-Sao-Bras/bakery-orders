from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Invoice",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("number", models.CharField(max_length=50, unique=True)),
                ("customer_name", models.CharField(max_length=150)),
                ("issue_date", models.DateField()),
                ("total_amount", models.DecimalField(decimal_places=2, max_digits=12)),
                ("status", models.CharField(choices=[("issued", "Issued"), ("canceled", "Canceled")], default="issued", max_length=10)),
                ("description", models.TextField(blank=True)),
            ],
            options={"ordering": ["-issue_date", "-id"]},
        ),
        migrations.CreateModel(
            name="MonthlyReport",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("month", models.PositiveSmallIntegerField()),
                ("year", models.PositiveSmallIntegerField()),
                ("total_invoiced", models.DecimalField(decimal_places=2, max_digits=14)),
                ("total_received", models.DecimalField(decimal_places=2, max_digits=14)),
                ("total_outstanding", models.DecimalField(decimal_places=2, max_digits=14)),
                ("generated_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={
                "ordering": ["-year", "-month", "-generated_at"],
                "unique_together": {("month", "year")},
            },
        ),
        migrations.CreateModel(
            name="Payment",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("amount_paid", models.DecimalField(decimal_places=2, max_digits=12)),
                ("payment_date", models.DateField()),
                ("invoice", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="payments", to="financial.invoice")),
            ],
            options={"ordering": ["-payment_date", "-id"]},
        ),
    ]
