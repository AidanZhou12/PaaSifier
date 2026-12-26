# PaaSifier

## Give me an image reference and I will give you a link

This platform turns container image reference and turns them into live apps running on my IBM Cloud virtual server instance

## How it works
![Workflow](assets/Workflow.png)
- Frontend and backend services run on my server with a Supabase PostgreSQL database for user accounts and login sessions; container and network state comes straight from Podman
- The frontend will call my backend API to interact with your Podman resources
- Start, stop, and delete any of your containers that are running on my server

## How to use

Visit the [site](http://52.116.203.29) and create an account. Create and manage your containers using my UI. Running containers with exposed ports will have links on the site to click and see your app live.

## Contributors

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push your changes
5. Open a pull request

## Contact

Feel free to reach me via email at [aidan2006@tamu.edu](mailto:aidan2006@tamu.edu) if you want to talk about something related to this project