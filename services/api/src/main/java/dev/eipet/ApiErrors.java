package dev.eipet;

import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
class ApiErrors {
    private static final Logger LOG = LoggerFactory.getLogger(ApiErrors.class);

    @ExceptionHandler(Exception.class)
    ResponseEntity<Map<String, String>> handle(Exception exception) {
        int status = exception instanceof ErrorResponse error ? error.getStatusCode().value() : 500;
        if (exception instanceof HttpMessageNotReadableException) {
            status = 400;
        }
        if (status >= 500) {
            LOG.error("Falha na API: {}", exception.getClass().getSimpleName());
        }
        String message = switch (status) {
            case 400 -> "Envie um texto não vazio de até 280 caracteres.";
            case 404 -> "Rota não encontrada.";
            case 405 -> "Método não permitido.";
            case 415 -> "Use application/json.";
            default -> "Não foi possível processar o pedido.";
        };
        return ResponseEntity.status(status).body(Map.of("code", "HTTP_" + status, "message", message));
    }
}
