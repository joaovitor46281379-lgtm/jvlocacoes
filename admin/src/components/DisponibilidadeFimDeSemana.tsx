import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePedidosAtivosNoPeriodo } from '@shared/hooks/use-disponibilidade'
import { dataInputParaDate, dateParaDataInput } from '@shared/lib/validations'

interface Props {
  totalMesas: number
  totalCadeiras: number
}

// Datas trabalhadas como 'yyyy-MM-dd' no fuso de Brasília, para não errar o dia.
function somarDias(dia: string, n: number): string {
  const [a, m, d] = dia.split('-').map(Number)
  const data = new Date(Date.UTC(a, m - 1, d + n))
  return data.toISOString().slice(0, 10)
}

function diaDaSemana(dia: string): number {
  const [a, m, d] = dia.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay() // 0=dom ... 6=sáb
}

function formatarDiaCurto(dia: string): string {
  const [, m, d] = dia.split('-')
  return `${d}/${m}`
}

/** Sábado do fim de semana atual (se hoje for sábado ou domingo) ou do próximo. */
function sabadoBase(): string {
  const hoje = dateParaDataInput(new Date())
  const dow = diaDaSemana(hoje)
  if (dow === 6) return hoje
  if (dow === 0) return somarDias(hoje, -1)
  return somarDias(hoje, 6 - dow)
}

function plural(n: number, singular: string, pluralForma: string) {
  return `${n} ${Math.abs(n) === 1 ? singular : pluralForma}`
}

export function DisponibilidadeFimDeSemana({ totalMesas, totalCadeiras }: Props) {
  const [semanasAFrente, setSemanasAFrente] = useState(0)

  const sabado = somarDias(sabadoBase(), semanasAFrente * 7)
  const domingo = somarDias(sabado, 1)

  const inicio = useMemo(() => dataInputParaDate(sabado), [sabado])
  const fim = useMemo(() => new Date(dataInputParaDate(somarDias(domingo, 1)).getTime() - 1), [domingo])

  const { data: pedidos = [], isLoading, isError } = usePedidosAtivosNoPeriodo(inicio, fim)

  const calcularDia = (dia: string) => {
    const doDia = pedidos.filter(
      (p: any) => dateParaDataInput(p.data_inicio) <= dia && dateParaDataInput(p.data_fim) >= dia
    )
    const mesasUsadas = doDia.reduce(
      (s: number, p: any) => s + (Number(p.quantidade) || 0) + (Number(p.mesas_avulsas) || 0), 0
    )
    const cadeirasUsadas = doDia.reduce(
      (s: number, p: any) => s + (Number(p.quantidade) || 0) * 4 + (Number(p.cadeiras_avulsas) || 0), 0
    )
    const mesasLivres = totalMesas - mesasUsadas
    const cadeirasLivres = totalCadeiras - cadeirasUsadas
    const jogos = Math.max(0, Math.min(mesasLivres, Math.floor(cadeirasLivres / 4)))
    return {
      dia,
      pedidos: doDia.length,
      mesasLivres,
      cadeirasLivres,
      jogos,
      mesasSobrando: Math.max(0, mesasLivres - jogos),
      cadeirasSobrando: Math.max(0, cadeirasLivres - jogos * 4),
    }
  }

  const dias = [
    { nome: 'Sábado', ...calcularDia(sabado) },
    { nome: 'Domingo', ...calcularDia(domingo) },
  ]
  // O que fica livre nos dois dias (serve para quem quer o fim de semana inteiro)
  const jogosFimDeSemana = Math.min(dias[0].jogos, dias[1].jogos)

  const rotulo =
    semanasAFrente === 0 ? 'Este fim de semana'
      : semanasAFrente === 1 ? 'Próximo fim de semana'
        : `Daqui a ${semanasAFrente} fins de semana`

  const corJogos = (n: number) =>
    n === 0 ? 'text-red-600' : n < 5 ? 'text-orange-500' : 'text-green-600'

  return (
    <section>
      <h2 className="text-lg font-semibold mb-3 text-slate-700">Disponível no Fim de Semana</h2>
      <div className="bg-white rounded-lg shadow p-4 sm:p-6 space-y-5">
        {/* Navegação entre fins de semana */}
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSemanasAFrente((n) => Math.max(0, n - 1))}
            disabled={semanasAFrente === 0}
            aria-label="Fim de semana anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="text-center">
            <div className="flex items-center justify-center gap-1.5 font-semibold text-slate-800">
              <CalendarDays className="h-4 w-4 text-slate-500" />
              {rotulo}
            </div>
            <div className="text-xs text-slate-500">
              Sáb {formatarDiaCurto(sabado)} e Dom {formatarDiaCurto(domingo)}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSemanasAFrente((n) => n + 1)}
            aria-label="Próximo fim de semana"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {isLoading ? (
          <div className="text-center text-sm text-slate-500 py-4">Calculando...</div>
        ) : isError ? (
          <div className="text-center text-sm text-red-600 py-4">Erro ao carregar os pedidos do fim de semana.</div>
        ) : (
          <>
            {/* Destaque: jogos livres nos dois dias */}
            <div className="rounded-lg bg-slate-50 p-4 text-center">
              <div className={`text-4xl font-bold ${corJogos(jogosFimDeSemana)}`}>{jogosFimDeSemana}</div>
              <div className="text-sm text-slate-600 mt-1">
                jogo{jogosFimDeSemana !== 1 ? 's' : ''} completo{jogosFimDeSemana !== 1 ? 's' : ''} livre{jogosFimDeSemana !== 1 ? 's' : ''} no fim de semana todo
              </div>
              <div className="text-xs text-slate-400 mt-0.5">1 jogo = 1 mesa + 4 cadeiras</div>
            </div>

            {/* Detalhe por dia */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {dias.map((d) => (
                <div key={d.dia} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex items-baseline justify-between">
                    <span className="font-semibold text-slate-800">{d.nome} {formatarDiaCurto(d.dia)}</span>
                    <span className="text-xs text-slate-500">{plural(d.pedidos, 'pedido', 'pedidos')}</span>
                  </div>
                  <div className={`text-2xl font-bold mt-2 ${corJogos(d.jogos)}`}>
                    {plural(d.jogos, 'jogo', 'jogos')}
                  </div>
                  {(d.mesasSobrando > 0 || d.cadeirasSobrando > 0) && (
                    <div className="text-xs text-slate-600 mt-1">
                      + sobram {d.mesasSobrando > 0 && plural(d.mesasSobrando, 'mesa', 'mesas')}
                      {d.mesasSobrando > 0 && d.cadeirasSobrando > 0 && ' e '}
                      {d.cadeirasSobrando > 0 && plural(d.cadeirasSobrando, 'cadeira', 'cadeiras')} avulsas
                    </div>
                  )}
                  <div className="text-xs text-slate-400 mt-2">
                    Livres: {plural(Math.max(0, d.mesasLivres), 'mesa', 'mesas')} · {plural(Math.max(0, d.cadeirasLivres), 'cadeira', 'cadeiras')}
                  </div>
                  {(d.mesasLivres < 0 || d.cadeirasLivres < 0) && (
                    <div className="text-xs text-red-600 font-medium mt-1">
                      Atenção: faltam
                      {d.mesasLivres < 0 && ` ${plural(-d.mesasLivres, 'mesa', 'mesas')}`}
                      {d.mesasLivres < 0 && d.cadeirasLivres < 0 && ' e'}
                      {d.cadeirasLivres < 0 && ` ${plural(-d.cadeirasLivres, 'cadeira', 'cadeiras')}`} para atender os pedidos
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Pedidos que ocupam o fim de semana */}
            {pedidos.length > 0 && (
              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">Pedidos neste fim de semana</p>
                <div className="divide-y rounded-lg border border-slate-200">
                  {pedidos.map((p: any) => (
                    <div key={p.id} className="px-3 py-2 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{p.nome_solicitante}</div>
                        <div className="text-xs text-slate-500">
                          {formatarDiaCurto(dateParaDataInput(p.data_inicio))} até {formatarDiaCurto(dateParaDataInput(p.data_fim))}
                        </div>
                      </div>
                      <div className="text-right text-xs flex-shrink-0">
                        <div className="font-semibold text-slate-800">{plural(Number(p.quantidade) || 0, 'jogo', 'jogos')}</div>
                        {Number(p.mesas_avulsas) > 0 && (
                          <div className="text-blue-700">+ {plural(Number(p.mesas_avulsas), 'mesa avulsa', 'mesas avulsas')}</div>
                        )}
                        {Number(p.cadeiras_avulsas) > 0 && (
                          <div className="text-purple-700">+ {plural(Number(p.cadeiras_avulsas), 'cadeira avulsa', 'cadeiras avulsas')}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-slate-400">
              Conta o estoque físico acima menos os pedidos pendentes, aguardando entrega e aguardando retirada que ocupam o sábado ou o domingo (jogos e itens avulsos).
            </p>
          </>
        )}
      </div>
    </section>
  )
}
