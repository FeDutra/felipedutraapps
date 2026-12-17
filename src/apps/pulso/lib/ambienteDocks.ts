import type {AmbienteView} from './ambientes';
export const DOCK_BENCHES = {
 cuidado:{agent:'cuidado',status:'ready'},
 eixo:{agent:'engenharia-produto',status:'ready'}, trama:{agent:'social-media',status:'ready'},
 forma:{agent:'designer',status:'ready'}, verbo:{agent:'comunicacao',status:'ready'},
 ritmo:{agent:'audiovisual',status:'ready'}, eco:{agent:'ressonancia',status:'ready'},
 forja:{agent:'forja',status:'planned'}, lastro:{agent:'financeiro',status:'ready'},
 prumo:{agent:'administrativo',status:'ready'},
 vinculo:{agent:'experiencia-cliente',status:'ready'}, vetor:{agent:'trafego',status:'ready'},
} as const;
export type DockBenchId=keyof typeof DOCK_BENCHES;
// Views, never ownership partitions. Future environments inherit EIXO and the common shell.
const memberships:Partial<Record<AmbienteView,readonly DockBenchId[]>>={
 business:['eixo','trama','vetor','vinculo','lastro','prumo'],
 studio:['ritmo','eco','verbo','forma','forja','eixo'],
 self:['cuidado','eixo','vinculo','lastro','verbo'], home:['eixo','vinculo','lastro'],
 out:['eixo','vinculo','verbo'], principal:['eixo','trama','verbo','forma','lastro'],
};
export function benchesForAmbiente(view:AmbienteView):readonly DockBenchId[]{return memberships[view]||['eixo'];}
