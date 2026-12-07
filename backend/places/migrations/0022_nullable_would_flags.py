from django.db import migrations, models


def _flag(verbose_name, db_column):
    return models.BooleanField(
        null=True,
        blank=True,
        default=None,
        verbose_name=verbose_name,
        db_column=db_column,
    )


class Migration(migrations.Migration):
    dependencies = [("places", "0021_place_external_link")]

    operations = [
        migrations.AlterField(
            model_name="visit",
            name="would_return",
            field=_flag("would return", "would_return"),
        ),
        migrations.AlterField(
            model_name="historicalvisit",
            name="would_return",
            field=_flag("would return", "would_return"),
        ),
        migrations.AlterField(
            model_name="visititem",
            name="would_order_again",
            field=_flag("would order again", "would_order_again"),
        ),
        migrations.AlterField(
            model_name="historicalvisititem",
            name="would_order_again",
            field=_flag("would order again", "would_order_again"),
        ),
    ]
