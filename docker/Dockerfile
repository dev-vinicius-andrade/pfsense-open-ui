# pfSense CE 2.9.0 with REST API for UI development
# Based on the official pfSense CE image
FROM pfsense/pfsense:2.9.0-RELEASE

# Install curl for healthcheck and fetch for package downloads
RUN pkg-static install -y curl

# Copy init script (mounted via docker-compose, but included as fallback)
COPY pfsense-init.sh /usr/local/etc/rc.d/99-restapi-init.sh
RUN chmod +x /usr/local/etc/rc.d/99-restapi-init.sh

# Expose HTTPS (webConfigurator + REST API) and HTTP
EXPOSE 443 80

# pfSense handles its own entrypoint; we just add the init overlay