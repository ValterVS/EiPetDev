# Dados locais e privacidade

O painel e a API são para uma pessoa em computador confiável. Web, API e a porta publicada do PostgreSQL ficam em loopback. Não use túnel público. Outros processos locais podem acessar a API sem autenticação. O volume do PostgreSQL não recebe criptografia adicional pelo aplicativo.

## Conteúdo e controle

A migração V1 cria local_profile, interactions e operations. A preferência de histórico começa ativada. A tabela de interações guarda o texto efetivamente enviado, a origem declarada (texto ou voz), a avaliação em JSONB, o modo e a data. Apenas avaliações bem-sucedidas geram conteúdo. A transcrição anterior à revisão não é gravada separadamente.

Desative **Salvar histórico neste computador** e aguarde a confirmação visual. A alteração incrementa a revisão do perfil. Uma avaliação iniciada antes da mudança não é salva se a revisão mudou durante a chamada. Reativar a opção não recupera conteúdo descartado. A exclusão geral também invalida gravações em trânsito daquela revisão.

Excluir uma ideia ou confirmar Excluir tudo apaga as linhas de conteúdo. A última resposta ainda pode estar visível na aba até reiniciar ou recarregar. O histórico de eventos da sessão guarda até oito transições, sem a frase. A remoção lógica no PostgreSQL não limpa backups, cópias de tela ou blocos físicos. Não há sincronização remota pelo EiPetDev.

O registro de operações é independente da preferência. Ele mantém UUID, capacidade, provedor, modelo, data, estado, latência quando concluída, tokens quando informados e custo estimado ou reservado, inclusive reserva zero em simulação. Isso evita repetição de pedidos e recomposição indevida do orçamento. Não contém frases, resposta ou chaves. Não há expiração automática nesta etapa. Não apague esse registro para contornar o teto.

## Áudio

Gravar inicia o pedido de permissão. O navegador tenta WebM/Opus ou MP4 conforme suporte e para em cerca de 29,5 s para deixar margem ao codec. Ao parar, a mídia é enviada ao backend local. Em OpenAI, o painel avisa antes da captura que o áudio será processado externamente. O usuário deve revisar o texto antes de avaliar.

O backend aceita até 4 MiB e de 0,1 a 30 s decodificados. Confere cabeçalho e contêiner e limita o FFmpeg a duas decodificações simultâneas, oito segundos e protocolos de pipe. O áudio é transitório. O aplicativo não o grava em arquivo, banco ou log. Libera as trilhas e referências do navegador, encerra o processo e limpa buffers de trabalho no servidor, inclusive no erro. Isso não garante apagamento forense da memória do sistema, do navegador ou de buffers internos de terceiros.

A leitura da fala usa a síntese do navegador e prioriza uma voz local pt-BR. O sistema pode escolher outra voz ou processar o texto remotamente. Marque Mudo antes de enviar se não quiser usar síntese. O adaptador OpenAI pede store=false na avaliação. Isso não substitui os termos e políticas de retenção do provedor. Não envie dados sensíveis no piloto.

A chave do piloto deve existir apenas no processo da API. Não a coloque na raiz, no frontend, em NEXT_PUBLIC_*, em prints, em logs ou no firmware.
