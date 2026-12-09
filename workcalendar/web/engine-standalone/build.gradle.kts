plugins {
    kotlin("jvm") version "2.3.0"
    kotlin("plugin.serialization") version "2.3.0"
    application
}
repositories { mavenCentral() }
kotlin { jvmToolchain(17) }
sourceSets.main { kotlin.srcDirs("../engine/src/main/kotlin", "../../domain/src/main/kotlin") }
dependencies { implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.9.0") }
application { mainClass.set("io.github.ceniorpomidor.workcalendar.web.MainKt") }
