package dev.eipet;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

// Modo do laboratório físico. O pago só existe por opção explícita e nunca em testes.
record DeviceMode(boolean paid, boolean test, String pilotId, int turns, String token) {
    static DeviceMode from(Map<String, String> env, Pilot pilot) {
        boolean test = "true".equals(env.get("EIPET_TEST"));
        String token = env.get("EIPET_DEVICE_TOKEN");
        if (!"true".equals(env.get("EIPET_DEVICE_PAID")))
            return new DeviceMode(false, test, null, 0, token);
        String id = env.getOrDefault("EIPET_DEVICE_PILOT_ID", "");
        String count = env.getOrDefault("EIPET_DEVICE_PILOT_TURNS", "3");
        if (!"openai".equals(pilot.name())
                || test
                || !id.matches("[a-z0-9][a-z0-9-]{2,39}")
                || !count.matches("[1-9]|10"))
            throw new IllegalStateException(
                    "Confira o provedor, o identificador e o limite do piloto físico.");
        return new DeviceMode(true, false, id, Integer.parseInt(count), token);
    }

    boolean open(Pilot pilot) {
        boolean matches =
                paid ? "openai".equals(pilot.name()) : test && "simulated".equals(pilot.name());
        return matches && token != null && token.length() >= 32;
    }

    @Override
    public String toString() {
        return "DeviceMode[paid=" + paid + ", pilotId=" + pilotId + "]";
    }
}

@Configuration
class DeviceModes {
    @Bean
    DeviceMode deviceMode(Pilot pilot) {
        return DeviceMode.from(System.getenv(), pilot);
    }
}

// Cada interação é reservada antes da chamada paga; falhas também contam e não há devolução.
@Service
class DevicePilot {
    private final JdbcTemplate db;
    private final DeviceMode mode;

    DevicePilot(JdbcTemplate db, DeviceMode mode) {
        this.db = db;
        this.mode = mode;
    }

    @Transactional
    public void claim(UUID audio) {
        if (!mode.paid()) return;
        db.update(
                "insert into device_pilot(id,max_interactions) values(?,?) on conflict do nothing",
                mode.pilotId(),
                mode.turns());
        int max =
                db.queryForObject(
                        "select max_interactions from device_pilot where id=? for update",
                        Integer.class,
                        mode.pilotId());
        if (max != mode.turns())
            throw new Problem(
                    409, "PILOT_CONFIG", "O limite de um piloto registrado não pode mudar.");
        if (db.queryForObject(
                "select exists(select 1 from device_interaction where audio_id=?)",
                Boolean.class,
                audio)) throw new Problem(409, "DUPLICATE", "Este pedido já foi registrado.");
        if (db.queryForObject(
                        "select count(*) from device_interaction where pilot_id=?",
                        Integer.class,
                        mode.pilotId())
                >= max)
            throw new Problem(429, "PILOT_LIMIT", "Limite de interações do piloto atingido.");
        db.update(
                "insert into device_interaction(audio_id,pilot_id) values(?,?)",
                audio,
                mode.pilotId());
    }

    void transcribed(UUID audio) {
        if (mode.paid())
            db.update("update device_interaction set transcribed=true where audio_id=?", audio);
    }

    // Uma avaliação por transcrição concluída. Texto avulso não gera chamada paga.
    void evaluate(String source) {
        if (!mode.paid()) return;
        if (!"voice".equals(source)
                || db.update(
                                """
update device_interaction set evaluated=true where audio_id=(
  select audio_id from device_interaction where pilot_id=? and transcribed and not evaluated
  order by created_at desc limit 1 for update)
""",
                                mode.pilotId())
                        != 1)
            throw new Problem(409, "PILOT_TURN", "Não há transcrição pendente neste piloto.");
    }
}
