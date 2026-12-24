package app.repcheck;

import android.content.Context;
import java.io.File;
import java.io.FileWriter;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Keeps the last crash or native error in a small file, so the app can show it after a restart. */
public final class CrashLog {

    private static final String FILE = "last-error.txt";

    private CrashLog() {
    }

    public static void write(Context context, String where, Throwable error) {
        try {
            StringWriter trace = new StringWriter();
            error.printStackTrace(new PrintWriter(trace));
            String stamp = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(new Date());
            String text = stamp + " " + where + "\n" + trace;
            try (FileWriter out = new FileWriter(new File(context.getFilesDir(), FILE), false)) {
                out.write(text.length() > 6000 ? text.substring(0, 6000) : text);
            }
        } catch (Throwable ignored) {
            // Never let logging fail the app.
        }
    }

    public static String read(Context context) {
        try {
            File file = new File(context.getFilesDir(), FILE);
            return file.exists() ? new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8) : null;
        } catch (Throwable e) {
            return null;
        }
    }

    /** Records any crash, then lets Android handle it as before. */
    public static void install(Context context) {
        final Context app = context.getApplicationContext();
        final Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, error) -> {
            write(app, "Crash on " + thread.getName(), error);
            if (previous != null) previous.uncaughtException(thread, error);
        });
    }
}
