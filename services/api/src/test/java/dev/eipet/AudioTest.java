package dev.eipet;

import static org.assertj.core.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.io.ByteArrayInputStream;

class AudioTest {
    private byte[] tone(String format, int duration) throws Exception {
        var p =
                new ProcessBuilder(
                                "ffmpeg",
                                "-loglevel",
                                "error",
                                "-f",
                                "lavfi",
                                "-i",
                                "sine=frequency=400",
                                "-t",
                                String.valueOf(duration),
                                "-c:a",
                                format.equals("webm") ? "libopus" : "aac",
                                "-movflags",
                                "frag_keyframe+empty_moov",
                                "-f",
                                format,
                                "pipe:1")
                        .redirectError(ProcessBuilder.Redirect.INHERIT)
                        .start();
        var data = p.getInputStream().readAllBytes();
        assertThat(p.waitFor()).isZero();
        return data;
    }

    @ParameterizedTest
    @ValueSource(strings = {"webm", "mp4"})
    void acceptsSyntheticMedia(String format) throws Exception {
        var wav = Audio.decode(new ByteArrayInputStream(tone(format, 1)), "audio/" + format);
        assertThat(wav.length).isBetween(30000, 35000);
    }

    @Test
    void rejectsLongMedia() throws Exception {
        var data = tone("webm", 31);
        assertThatThrownBy(() -> Audio.decode(new ByteArrayInputStream(data), "audio/webm"))
                .isInstanceOf(Problem.class);
    }

    @Test
    void rejectsSizeAndSpoofedMedia() {
        assertThatThrownBy(
                        () ->
                                Audio.decode(
                                        new ByteArrayInputStream(new byte[Audio.MAX_FILE + 1]),
                                        "audio/mp4"))
                .isInstanceOfSatisfying(Problem.class, e -> assertThat(e.status).isEqualTo(413));
        assertThatThrownBy(
                        () -> Audio.decode(new ByteArrayInputStream(new byte[100]), "audio/webm"))
                .isInstanceOfSatisfying(Problem.class, e -> assertThat(e.status).isEqualTo(422));
    }
}
