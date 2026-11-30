from django.core.management.base import BaseCommand

from discovery.overture.embed import EMBED_BATCH_SIZE, embed_batch, prune_orphans


class Command(BaseCommand):
    help = (
        "Gera vetores semânticos dos lugares Overture que ainda não têm (ou mudaram). "
        "Padrão: enfileira na fila 'overture' (celery-import)."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--sync",
            action="store_true",
            help="Roda aqui mesmo, em lotes, até terminar (ex.: dev ou primeira carga)",
        )
        parser.add_argument("--batch-size", type=int, default=EMBED_BATCH_SIZE)

    def handle(self, *args, **options):
        if not options["sync"]:
            from discovery.tasks import embed_overture_places

            embed_overture_places.apply_async(queue="overture")
            self.stdout.write(self.style.SUCCESS("Enfileirado na fila 'overture'."))
            return

        size = options["batch_size"]
        total = 0
        while True:
            done = embed_batch(limit=size)
            total += done
            self.stdout.write(f"  +{done} (total {total})")
            if done < size:
                break
        pruned = prune_orphans()
        self.stdout.write(
            self.style.SUCCESS(f"{total} vetores gerados, {pruned} órfãos removidos.")
        )
