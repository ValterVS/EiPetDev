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

## Conversas na Etapa 02.1

A migração V2 cria ideas e vincula as interações. O servidor guarda título, descrição original, resumo derivado em dez campos, etapa, versão e datas. Com histórico ativo, só uma avaliação válida e ainda atual altera o resumo e as mensagens. Uma alteração da preferência durante o processamento impede a gravação. A ordem é a das transações confirmadas no servidor. Desativar depois da conclusão não remove uma gravação anterior.

Desativar mantém as ideias antigas consultáveis. Você ainda pode editar seus títulos e etapas ou excluí-las explicitamente. A primeira continuação com a gravação desligada cria uma cópia temporária na memória da página. Cada envio dessa cópia inclui a descrição, o resumo e no máximo três trocas abreviadas. O servidor nunca grava conteúdo recebido como sessão temporária, mesmo se o histórico for reativado. Trocar de ideia, reiniciar o simulador ou recarregar descarta a cópia. O painel não usa armazenamento do navegador para conversas. Reabra a ideia salva ou inicie outra para voltar a gravar.

A exclusão de uma ideia remove resumo e interações em cascata. A contabilidade permanece independente e pode incluir a categoria do erro, status HTTP, código de uma lista permitida e identificador técnico do provedor. Nenhuma reserva é liberada pela exclusão. Revise também cópias e backups que você criou. A busca é uma consulta GET local. Evite expor a URL ou ativar logs de acesso com parâmetros.

O modo OpenAI envia contexto limitado inclusive quando o armazenamento local está desligado. Alterar a preferência ou excluir dados locais não revoga uma transmissão já feita.

## Perfil do mascote

O estúdio mantém a comparação em memória. Só os favoritos usam armazenamento local, na chave `eipet.favoritos.v1` do navegador por origem. Ao clicar no coração, guarda-se apenas uma lista de IDs do catálogo, inclusive com histórico desligado. Não há sincronização com o painel, servidor ou outro navegador. Remova cada marca pelo coração ou limpe os dados do site para esquecer a lista. Quando o navegador bloqueia o armazenamento, a seleção dura até sair ou recarregar. A exclusão do perfil no painel não afeta os favoritos.

O painel lê o perfil ao conectar e atualiza o vínculo ao concluir operações. Alterações manuais valem na aba e só **Salvar preferências** grava o nome curto e as escolhas no PostgreSQL, inclusive quando o histórico está desativado. Use um apelido sem dados pessoais. O perfil não entra nos pedidos ao provedor. **Restaurar padrões** prepara uma prévia. **Excluir personalização** remove o perfil e recupera o padrão inicial.

O vínculo guarda um único contador agregado no perfil local. Cada avaliação com interação textual efetivamente salva após a migração soma um ponto. Não há reconstrução retroativa nem lista de eventos de vínculo. Uma troca temporária, com histórico desligado ou invalidada por mudança de privacidade, não incrementa o contador. Ele fica congelado e visível até haver uma nova troca salva. Apagar conversas ou mudar de personagem preserva a contagem. Use **Zerar vínculo** para removê-la separadamente. Para remover tudo, exclua o histórico, a personalização e o vínculo. A contabilidade técnica permanece independente.

No [modo OpenAI do dispositivo](hardware/etapa-06.md#modo-openai-no-dispositivo), desligado por padrão, a voz capturada pela placa é normalizada em memória e enviada ao provedor para transcrição. O banco guarda, além dos textos sujeitos à preferência de histórico, apenas identificadores e estados das interações do piloto.
