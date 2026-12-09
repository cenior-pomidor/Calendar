plugins {
    alias(libs.plugins.kotlinJvm)
    application
}
kotlin { jvmToolchain(17) }
dependencies { implementation(project(":workcalendar:domain")) }
application { mainClass.set("io.github.ceniorpomidor.workcalendar.web.MainKt") }
