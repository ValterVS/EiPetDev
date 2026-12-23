package dev.eipet;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

@RestControllerAdvice
class ApiErrors {
    private static final Logger LOG = LoggerFactory.getLogger(ApiErrors.class);

    @ExceptionHandler(Exception.class)
    ResponseEntity<Map<String, String>> handle(Exception exception) {
        if (exception instanceof Problem problem) {
            LOG.warn("Operação recusada: {}", problem.code);
            return ResponseEntity.status(problem.status)
                    .body(Map.of("code", problem.code, "message", problem.getMessage()));
        }
        int status = exception instanceof ErrorResponse error ? error.getStatusCode().value() : 500;
        if (exception instanceof HttpMessageNotReadableException
                || exception instanceof org.springframework.beans.TypeMismatchException) {
            status = 400;
        }
        if (status >= 500) {
            LOG.error("Falha na API: {}", exception.getClass().getSimpleName());
        }
        String message =
                switch (status) {
                    case 400 -> "Confira os campos, limites e cabeçalhos da requisição.";
                    case 404 -> "Rota não encontrada.";
                    case 405 -> "Método não permitido.";
                    case 415 -> "Confira o tipo de conteúdo aceito pelo endpoint.";
                    default -> "Não foi possível processar o pedido.";
                };
        return ResponseEntity.status(status)
                .body(Map.of("code", "HTTP_" + status, "message", message));
    }
}
