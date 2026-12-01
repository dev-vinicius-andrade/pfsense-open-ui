# Custom pfSense CE 2.9.0 Docker image for UI development
# Built on auchida/freebsd with pfSense CE packages from the official Netgate repo.
# This guarantees /bin/sh, pkg, and all FreeBSD tools are available.

FROM auchida/freebsd:latest

# Install curl and bash for healthcheck and REST API init script
RUN pkg update && pkg install -y curl bash

# Configure the Netgate pfSense CE 2.9.0 package repository
RUN mkdir -p /usr/local/etc/pkg/repos /usr/local/share/pfSense/keys/pkg && \
    echo 'pfSense-core: {' > /usr/local/etc/pkg/repos/pfSense-core.conf && \
    echo '  url: "https://pkg.pfsense.org/pfSense_v2_9_0_amd64-core"' >> /usr/local/etc/pkg/repos/pfSense-core.conf && \
    echo '  mirror_type: "srv"' >> /usr/local/etc/pkg/repos/pfSense-core.conf && \
    echo '  signature_type: "none"' >> /usr/local/etc/pkg/repos/pfSense-core.conf && \
    echo '  enabled: yes' >> /usr/local/etc/pkg/repos/pfSense-core.conf && \
    echo '}' >> /usr/local/etc/pkg/repos/pfSense-core.conf && \
    echo 'pfSense: {' > /usr/local/etc/pkg/repos/pfSense.conf && \
    echo '  url: "https://pkg.pfsense.org/pfSense_v2_9_0_amd64-pfSense_v2_9_0"' >> /usr/local/etc/pkg/repos/pfSense.conf && \
    echo '  mirror_type: "srv"' >> /usr/local/etc/pkg/repos/pfSense.conf && \
    echo '  signature_type: "none"' >> /usr/local/etc/pkg/repos/pfSense.conf && \
    echo '  enabled: yes' >> /usr/local/etc/pkg/repos/pfSense.conf && \
    echo '}' >> /usr/local/etc/pkg/repos/pfSense.conf

# Update pkg db with pfSense repos and install pfSense base + REST API
RUN pkg update -f && \
    pkg install -y pfSense-base pfSense-rc pfSense-pkg-RESTAPI || \
    echo "[WARN] Some pfSense packages may not be available; REST API will be installed via init script"

# Copy init script (also mounted via docker-compose as fallback)
COPY pfsense-init.sh /usr/local/etc/rc.d/99-restapi-init.sh
RUN chmod +x /usr/local/etc/rc.d/99-restapi-init.sh

# Expose HTTPS (webConfigurator + REST API) and HTTP
EXPOSE 443 80

# Use a simple shell entrypoint so the container stays alive
CMD ["/bin/sh", "-c", "/usr/local/etc/rc.d/99-restapi-init.sh & exec /bin/sh"]