FROM eclipse-temurin:21-jdk

WORKDIR /app

COPY lib/fastcgi-lib.jar lib/fastcgi-lib.jar
COPY server/Main.java server/Main.java

RUN javac -cp lib/fastcgi-lib.jar -d out server/Main.java

CMD ["java", "-DFCGI_PORT=9000", "-cp", "out:lib/fastcgi-lib.jar", "server.Main"]