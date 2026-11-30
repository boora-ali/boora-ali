from django.core.management.base import BaseCommand, CommandError

from discovery.overture.importer import run_import
from discovery.sources.base import BBox


def _parse_bbox(value: str) -> BBox:
    try:
        south, west, north, east = (float(p) for p in value.split(","))
    except ValueError as exc:
        raise CommandError("--bbox must be S,W,N,E") from exc
    return BBox(south=south, west=west, north=north, east=east)


class Command(BaseCommand):
    help = "Importa lugares do Overture (Brasil) para a descoberta."

    def add_arguments(self, parser):
        parser.add_argument("--release", help="Release Overture (padrão: a mais nova)")
        parser.add_argument(
            "--force", action="store_true", help="Reimporta mesmo se já importada"
        )
        parser.add_argument(
            "--partial",
            action="store_true",
            help="Permite --bbox: SUBSTITUI a tabela inteira pelo recorte (só dev)",
        )
        parser.add_argument(
            "--bbox",
            help=(
                "Recorte S,W,N,E, use --bbox=S,W,N,E (import parcial, ex. dev); "
                "padrão: Brasil inteiro"
            ),
        )

    def handle(self, *args, **options):
        bbox = _parse_bbox(options["bbox"]) if options.get("bbox") else None
        if bbox is not None and not options["partial"]:
            raise CommandError(
                "--bbox substitui a tabela inteira pelo recorte; "
                "use junto com --partial (somente em dev)"
            )
        kwargs = {"release": options.get("release"), "force": options["force"]}
        if bbox is not None:
            kwargs.update(bbox=bbox, allow_partial=True)
        rec = run_import(**kwargs)
        msg = (
            f"Overture {rec.release}: {rec.status} ({rec.row_count} linhas) {rec.error}"
        )
        if rec.status == "failed":
            raise CommandError(msg)
        self.stdout.write(self.style.SUCCESS(msg))
