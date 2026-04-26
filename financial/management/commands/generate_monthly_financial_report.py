from datetime import date

from django.core.management.base import BaseCommand

from financial.services import generate_monthly_report


class Command(BaseCommand):
    help = "Generate or update monthly financial report snapshot."

    def add_arguments(self, parser):
        parser.add_argument("--month", type=int, help="Month number (1-12).")
        parser.add_argument("--year", type=int, help="Year (e.g. 2026).")

    def handle(self, *args, **options):
        today = date.today()
        month = options.get("month") or today.month
        year = options.get("year") or today.year

        report = generate_monthly_report(month=month, year=year)
        self.stdout.write(
            self.style.SUCCESS(
                f"Monthly report generated for {month:02d}/{year}: "
                f"invoiced={report.total_invoiced}, received={report.total_received}, "
                f"outstanding={report.total_outstanding}"
            )
        )
