import { ChangeDetectionStrategy, Component, inject, OnDestroy, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router } from '@angular/router';

/** Trocas de página mais rápidas que isto não mostram nada, para a tela não piscar. */
const ATRASO_PARA_MOSTRAR_MS = 120;

/** Depois de aparecer, fica pelo menos este tempo: um carregamento que some na mesma hora parece defeito. */
const TEMPO_MINIMO_NA_TELA_MS = 500;

/** Emblema da SerraDrive com um círculo girando em volta, enquanto a próxima página carrega. */
@Component({
    selector: 'app-tela-carregando',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @if (visivel()) {
        <div class="fundo" role="status" aria-live="polite">
            <div class="selo">
                <span class="anel" aria-hidden="true"></span>
                <img src="img/serradrive-emblema.png" alt="" />
            </div>
            <span class="sr-only">Carregando a página</span>
        </div>
        }
    `,
    styles: `
        .fundo {
            position: fixed;
            inset: 0;
            /* Abaixo do aviso "acordando o servidor" (2000), para os dois poderem aparecer juntos. */
            z-index: 1500;
            display: flex;
            align-items: center;
            justify-content: center;
            background-color: rgb(10 20 14 / 0.55);
        }

        .selo {
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 148px;
            height: 148px;
            border-radius: 50%;
            background-color: #1f3d2b;
        }

        .selo img {
            width: 104px;
            height: auto;
        }

        /* O círculo em volta: um trilho claro com um arco laranja girando. */
        .anel {
            position: absolute;
            inset: -9px;
            border: 5px solid rgb(255 255 255 / 0.28);
            border-top-color: #f47b20;
            border-right-color: #f47b20;
            border-radius: 50%;
            animation: girar 0.9s linear infinite;
        }

        @keyframes girar {
            to {
                transform: rotate(360deg);
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .anel {
                animation: none !important;
            }
        }
    `,
})
export class TelaCarregando implements OnDestroy {
    protected readonly visivel = signal(false);

    private espera?: ReturnType<typeof setTimeout>;
    private saida?: ReturnType<typeof setTimeout>;
    private apareceuEm = 0;

    constructor() {
        inject(Router)
            .events.pipe(takeUntilDestroyed())
            .subscribe((evento) => {
                if (evento instanceof NavigationStart) this.comecar();
                else if (
                    evento instanceof NavigationEnd ||
                    evento instanceof NavigationCancel ||
                    evento instanceof NavigationError
                )
                    this.terminar();
            });
    }

    ngOnDestroy(): void {
        clearTimeout(this.espera);
        clearTimeout(this.saida);
    }

    private comecar(): void {
        clearTimeout(this.saida);
        clearTimeout(this.espera);

        // Já está na tela (um redirecionamento emenda uma navegação na outra): só continua.
        if (this.visivel()) return;

        this.espera = setTimeout(() => {
            this.apareceuEm = Date.now();
            this.visivel.set(true);
        }, ATRASO_PARA_MOSTRAR_MS);
    }

    private terminar(): void {
        clearTimeout(this.espera);

        if (!this.visivel()) return;

        const falta = Math.max(0, TEMPO_MINIMO_NA_TELA_MS - (Date.now() - this.apareceuEm));

        clearTimeout(this.saida);
        this.saida = setTimeout(() => this.visivel.set(false), falta);
    }
}
