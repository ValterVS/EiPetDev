package dev.eipet;

import java.io.IOException;
import java.util.UUID;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
class RequestTrace extends OncePerRequestFilter {
    static final String HEADER = "X-Request-Id";
    private static final Logger LOG = LoggerFactory.getLogger(RequestTrace.class);

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws IOException, ServletException {
        String id = UUID.randomUUID().toString();
        response.setHeader(HEADER, id);
        try {
            chain.doFilter(request, response);
        } finally {
            if ("POST".equals(request.getMethod())) {
                LOG.info("POST requestId={} status={}", id, response.getStatus());
            }
        }
    }
}
