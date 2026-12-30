# What `alerts` runs. It is apart from Techie, so that a version of Techie that is broken can still be told.
FROM alpine:3.25.1
RUN apk upgrade --no-cache
COPY alerts.sh /usr/local/bin/alerts
USER nobody
ENTRYPOINT ["alerts"]
CMD ["watch"]
