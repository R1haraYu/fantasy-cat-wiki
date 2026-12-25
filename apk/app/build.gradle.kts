import org.gradle.api.tasks.Sync
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.blackcat.wiki"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.blackcat.wiki"
        minSdk = 26
        targetSdk = 34
        versionCode = 19121
        versionName = "1.12.1"

        val updateUrl = (project.findProperty("updateManifestUrl") as String?)
            ?: "https://github.com/R1haraYu/fantasy-cat-wiki/releases/latest/download/latest.json"
        buildConfigField("String", "UPDATE_MANIFEST_URL", "\"$updateUrl\"")
        buildConfigField("String", "APP_VERSION", "\"1.12.1\"")
    }

    buildFeatures {
        buildConfig = true
    }

    sourceSets {
        getByName("main") {
            // Site files are generated into build/ so the source tree is not
            // duplicated. Local: ../site. GitHub root-site: -PwikiSiteDir=..
            assets.srcDirs(
                "src/main/assets",
                layout.buildDirectory.dir("generated/wiki-assets")
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }

    val keystoreProps = Properties().apply {
        val f = rootProject.file("keystore/keystore.properties")
        if (f.exists()) f.inputStream().use { load(it) }
    }
    signingConfigs {
        create("release") {
            if (keystoreProps.isNotEmpty()) {
                storeFile = rootProject.file("keystore/" + keystoreProps.getProperty("storeFile"))
                storeType = keystoreProps.getProperty("storeType") ?: "PKCS12"
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("release")
            isDebuggable = false
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    // MP4 must stay stored, not compressed, or the video player cannot read a length.
    androidResources {
        noCompress += listOf("mp4", "webm")
    }
}

val wikiSiteDir = providers.gradleProperty("wikiSiteDir").orElse("../../site")
val generatedWikiAssets = layout.buildDirectory.dir("generated/wiki-assets")
val prepareWikiAssets = tasks.register<Sync>("prepareWikiAssets") {
    from(wikiSiteDir.get()) {
        exclude("apk/**", ".github/**", ".git/**", "build-release/**", "release/**", "README*")
        exclude("img/**/*.png", "img/**/*.jpg", "img/**/*.jpeg")
    }
    into(generatedWikiAssets)
}

tasks.named("preBuild").configure { dependsOn(prepareWikiAssets) }

dependencies {
}
