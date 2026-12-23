package dev.eipet;

class Problem extends RuntimeException {
    final int status;
    final String code;

    Integer externalStatus;
    String externalCode;
    String requestId;

    Problem external(int status, String code, String id) {
        externalStatus = status;
        externalCode = code;
        requestId = id;
        return this;
    }

    Problem(int status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    static Problem invalid() {
        return new Problem(502, "INVALID_RESPONSE", "Resposta incompatível do provedor.");
    }

    static Problem cancelled() {
        return new Problem(409, "CANCELLED", "Operação interrompida.");
    }
}
