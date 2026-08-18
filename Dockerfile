# Static preview build: serves the Our Journey memory site with nginx.
FROM nginx:alpine

COPY . /usr/share/nginx/html/

# The site's entry page has a space in its name, so expose it as the index.
RUN cp "/usr/share/nginx/html/Our Journey.dc.html" /usr/share/nginx/html/index.html

EXPOSE 80
