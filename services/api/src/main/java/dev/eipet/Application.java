package dev.eipet;

import com.fasterxml.jackson.databind.cfg.CoercionAction;
import com.fasterxml.jackson.databind.cfg.CoercionInputShape;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Profile;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@SpringBootApplication
public class Application {
    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }

    @Bean
    Jackson2ObjectMapperBuilderCustomizer strictStrings() {
        return builder ->
                builder.postConfigurer(
                        mapper -> {
                            var strings = mapper.coercionConfigFor(String.class);
                            strings.setCoercion(CoercionInputShape.Integer, CoercionAction.Fail);
                            strings.setCoercion(CoercionInputShape.Float, CoercionAction.Fail);
                            strings.setCoercion(CoercionInputShape.Boolean, CoercionAction.Fail);
                        });
    }

    @Bean
    @Profile("local")
    WebMvcConfigurer localCors() {
        return new WebMvcConfigurer() {
            @Override
            public void addCorsMappings(CorsRegistry registry) {
                registry.addMapping("/api/**")
                        .allowedOrigins("http://localhost:3000", "http://127.0.0.1:3000")
                        .allowedMethods("GET", "POST", "PUT", "DELETE")
                        .allowedHeaders("Content-Type", "Idempotency-Key", "X-Provider")
                        .exposedHeaders(RequestTrace.HEADER);
            }
        };
    }
}
