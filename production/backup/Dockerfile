# What `backup` runs: the `pg_dump` of the same Postgres as `db`, and restic. Update both images of Postgres at once.
FROM restic/restic:0.20.0 AS restic

FROM postgres:18.7-alpine
COPY --from=restic /usr/bin/restic /usr/local/bin/restic
COPY backup.sh /usr/local/bin/backup
# Where the volume of the signs goes. Whoever is given it first, `app` has to be able to write there too.
RUN mkdir --mode 1777 /signs
# Its folder, /var/lib/postgresql, belongs to it, and so does the volume that Compose puts there.
USER postgres
ENTRYPOINT ["backup"]
CMD ["every-hour"]
